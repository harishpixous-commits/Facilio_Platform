using System.Data;
using System.Text;
using Dapper;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Npgsql;

namespace Facilio.BAL.Services;

/// <summary>Thrown inside a stock transaction when a change is not allowed; turned into a 409.</summary>
public sealed class StockException(string message) : Exception(message);

/// <summary>
/// Stores, items, stock levels and the movement ledger, and parts on work
/// orders (reserve, issue, return). Every stock change runs in one MySQL
/// transaction with the stock row locked, so stock never goes below zero and
/// two people cannot spend the same unit.
/// </summary>
public sealed class InventoryService(
    NumberingService numbering,
    FileService files,
    AuditService audit,
    DbConnectionFactory factory)
{
    public static readonly string[] Units = ["pcs", "set", "box", "pair", "m", "kg", "l", "roll", "can", "pack"];

    // ----------------------------------------------------------- ledger core

    /// <summary>
    /// Changes stock of one item in one store. <paramref name="onHandDelta"/> moves
    /// physical stock (and writes a ledger row); <paramref name="reservedDelta"/>
    /// moves reservations. Receipts update the item's weighted average cost.
    /// </summary>
    public static async Task<decimal> MoveAsync(NpgsqlConnection db, IDbTransaction tx, Guid orgId, Guid itemId, Guid storeId,
        string kind, decimal onHandDelta, decimal reservedDelta, decimal unitCost, Guid? taskId, Guid? poId, string? note, Guid? userId)
    {
        // The item row is always locked first, so every change to one item queues
        // behind the others in the same order (no deadlocks between two transfers).
        var item = await db.QuerySingleAsync<(string Name, string Unit, decimal UnitCost)>(
            "SELECT name, unit, unit_cost FROM inventory_items WHERE id = @Id AND org_id = @OrgId FOR UPDATE", new { Id = itemId, OrgId = orgId }, tx);
        await db.ExecuteAsync("""
            INSERT INTO item_stock (id, org_id, store_id, item_id, on_hand, reserved) VALUES (gen_random_uuid()::text, @OrgId, @StoreId, @ItemId, 0, 0) ON CONFLICT DO NOTHING
            """, new { OrgId = orgId, StoreId = storeId, ItemId = itemId }, tx);
        var stock = await db.QuerySingleAsync<(decimal OnHand, decimal Reserved)>(
            "SELECT on_hand, reserved FROM item_stock WHERE store_id = @StoreId AND item_id = @ItemId FOR UPDATE",
            new { StoreId = storeId, ItemId = itemId }, tx);

        var onHand = stock.OnHand + onHandDelta;
        var reserved = stock.Reserved + reservedDelta;
        if (onHand < 0)
            throw new StockException($"Only {stock.OnHand:0.##} {item.Unit} of {item.Name} in this store.");
        if (reserved < 0) reserved = 0;
        if (reserved > onHand)
            throw new StockException($"Only {Math.Max(0, stock.OnHand - stock.Reserved):0.##} {item.Unit} of {item.Name} are free in this store (the rest is reserved).");

        if (kind is "receipt" or "opening" && onHandDelta > 0)
        {
            var total = await db.ExecuteScalarAsync<decimal>(
                "SELECT COALESCE(SUM(on_hand), 0) FROM item_stock WHERE item_id = @ItemId", new { ItemId = itemId }, tx);
            var average = total + onHandDelta == 0 ? unitCost
                : Math.Round((total * item.UnitCost + onHandDelta * unitCost) / (total + onHandDelta), 2);
            await db.ExecuteAsync("UPDATE inventory_items SET unit_cost = @Cost WHERE id = @Id", new { Cost = average, Id = itemId }, tx);
        }

        await db.ExecuteAsync("UPDATE item_stock SET on_hand = @OnHand, reserved = @Reserved WHERE store_id = @StoreId AND item_id = @ItemId",
            new { OnHand = onHand, Reserved = reserved, StoreId = storeId, ItemId = itemId }, tx);
        if (onHandDelta != 0)
            await db.ExecuteAsync("""
                INSERT INTO stock_movements (id, org_id, item_id, store_id, kind, quantity, unit_cost, balance, task_id, po_id, note, by_user, created_at)
                VALUES (gen_random_uuid()::text, @OrgId, @ItemId, @StoreId, @Kind, @Qty, @Cost, @Balance, @TaskId, @PoId, @Note, @User, (NOW() AT TIME ZONE 'UTC'))
                """, new
            {
                OrgId = orgId, ItemId = itemId, StoreId = storeId, Kind = kind, Qty = onHandDelta,
                Cost = unitCost == 0 ? item.UnitCost : unitCost, Balance = onHand, TaskId = taskId, PoId = poId, Note = note, User = userId
            }, tx);
        return onHand;
    }

    /// <summary>Runs work in one transaction; stock problems become a 409 with a plain message.</summary>
    public async Task<ServiceResult> InTransactionAsync(Func<NpgsqlConnection, IDbTransaction, Task> work, CancellationToken ct)
    {
        await using var db = await factory.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        try
        {
            await work(db, tx);
            await tx.CommitAsync(ct);
            return ServiceResult.Success();
        }
        catch (StockException ex)
        {
            await tx.RollbackAsync(CancellationToken.None);
            return ServiceResult.Fail("stock", ex.Message, 409);
        }
    }

    // ----------------------------------------------------------------- items

    private const string ItemSelect = """
        SELECT i.id, i.sku, i.name, i.category, i.unit, i.unit_cost, i.reorder_level, i.reorder_qty,
               i.preferred_vendor_id, v.name AS preferred_vendor_name, i.active, i.photo_file_id,
               COALESCE(s.on_hand, 0) AS on_hand, COALESCE(s.reserved, 0) AS reserved,
               COALESCE(s.on_hand, 0) - COALESCE(s.reserved, 0) AS available,
               COALESCE(o.on_order, 0) AS on_order,
               ROUND(COALESCE(s.on_hand, 0) * i.unit_cost, 2) AS stock_value,
               (i.reorder_level > 0 AND COALESCE(s.on_hand, 0) - COALESCE(s.reserved, 0) <= i.reorder_level) AS low
        FROM inventory_items i
        LEFT JOIN vendors v ON v.id = i.preferred_vendor_id
        LEFT JOIN (SELECT item_id, SUM(on_hand) AS on_hand, SUM(reserved) AS reserved FROM item_stock
                   WHERE (@StoreId IS NULL OR store_id = @StoreId) GROUP BY item_id) s ON s.item_id = i.id
        LEFT JOIN (SELECT l.item_id, SUM(l.quantity - l.received_qty) AS on_order FROM purchase_order_lines l
                   JOIN purchase_orders po ON po.id = l.po_id
                   WHERE po.status IN ('draft','sent','partially_received') AND l.item_id IS NOT NULL GROUP BY l.item_id) o ON o.item_id = i.id
        """;

    public async Task<PagedResult<ItemListItem>> ListItemsAsync(Guid orgId, ItemQuery query, CancellationToken ct = default)
    {
        var where = new StringBuilder("i.org_id = @OrgId AND i.deleted_at IS NULL");
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("StoreId", query.StoreId);
        where.Append(query.Active is false ? " AND i.active = 0" : query.Active is true ? " AND i.active = 1" : "");
        if (query.StoreId is not null) where.Append(" AND s.item_id IS NOT NULL");
        if (!string.IsNullOrWhiteSpace(query.Category)) { where.Append(" AND i.category = @Category"); p.Add("Category", query.Category); }
        switch (query.Stock)
        {
            case "low": where.Append(" AND i.reorder_level > 0 AND COALESCE(s.on_hand, 0) - COALESCE(s.reserved, 0) <= i.reorder_level"); break;
            case "out": where.Append(" AND COALESCE(s.on_hand, 0) - COALESCE(s.reserved, 0) <= 0"); break;
            case "in": where.Append(" AND COALESCE(s.on_hand, 0) - COALESCE(s.reserved, 0) > i.reorder_level"); break;
        }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (i.name ILIKE @Search OR i.sku ILIKE @Search OR i.category ILIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }
        var order = query.Sort switch
        {
            "sku" => "i.sku", "available" => "available", "value" => "stock_value DESC", _ => "i.name"
        };
        var pageSize = query.PageSize is 5 or 10 or 20 or 50 or 100 ? query.PageSize : 20;
        var page = Math.Max(1, query.Page);
        p.Add("Limit", pageSize);
        p.Add("Offset", (page - 1) * pageSize);
        var from = ItemSelect[ItemSelect.IndexOf("FROM inventory_items i", StringComparison.Ordinal)..];
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(1) {from} WHERE {where}", p, ct);
        var rows = await factory.QueryAsync<ItemListItem>($"{ItemSelect} WHERE {where} ORDER BY {order} LIMIT @Limit OFFSET @Offset", p, ct);
        return new PagedResult<ItemListItem>
        {
            Items = rows.ToList(), Total = (int)total, Page = page, PageSize = pageSize
        };
    }

    public async Task<ServiceResult<ItemDetail>> GetItemAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var item = await factory.QuerySingleAsync<ItemListItem>($"{ItemSelect} WHERE i.org_id = @OrgId AND i.id = @Id AND i.deleted_at IS NULL",
            new { OrgId = orgId, Id = id, StoreId = (Guid?)null }, ct);
        if (item is null) return ServiceResult<ItemDetail>.Fail("not_found", "Item not found.", 404);
        var description = await factory.ScalarAsync<string>("SELECT description FROM inventory_items WHERE id = @Id", new { Id = id }, ct);
        var stock = await factory.QueryAsync<StockLevel>("""
            SELECT s.store_id, st.name AS store_name, st.code AS store_code, s.on_hand, s.reserved, s.on_hand - s.reserved AS available, s.bin
            FROM item_stock s JOIN stores st ON st.id = s.store_id
            WHERE s.item_id = @Id AND s.org_id = @OrgId ORDER BY st.name
            """, new { Id = id, OrgId = orgId }, ct);
        var movements = await ListMovementsAsync(orgId, new MovementQuery { ItemId = id, PageSize = 50 }, ct);
        return ServiceResult<ItemDetail>.Success(new ItemDetail
        {
            Item = item, Description = description, Stock = stock.ToList(), Movements = movements.Items,
            PhotoUrl = item.PhotoFileId is { } photo ? files.SignedUrl(orgId, photo) : null
        });
    }

    public async Task<ServiceResult<ItemDetail>> SaveItemAsync(Guid orgId, Guid? id, ItemRequest request, Guid userId, CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length > 160) errors["name"] = "Enter a name (up to 160 characters).";
        if (string.IsNullOrWhiteSpace(request.Unit) || request.Unit.Trim().Length > 16) errors["unit"] = "Enter the unit (pcs, m, l…).";
        if (request.UnitCost < 0 || request.ReorderLevel < 0 || request.ReorderQty < 0) errors["unitCost"] = "Numbers cannot be negative.";
        if (request.PreferredVendorId is { } vendor && await factory.ScalarAsync<long>(
                "SELECT COUNT(1) FROM vendors WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL", new { Id = vendor, OrgId = orgId }, ct) == 0)
            errors["preferredVendorId"] = "That vendor does not exist.";
        if (request.PhotoFileId is { } photo && await files.OrgOfAsync(photo, ct) != orgId) errors["photoFileId"] = "Upload the photo again.";
        var sku = request.Sku?.Trim().ToUpperInvariant();
        if (!string.IsNullOrEmpty(sku))
        {
            if (sku.Length > 40 || !sku.All(c => char.IsLetterOrDigit(c) || c is '-' or '_' or '/' or '.'))
                errors["sku"] = "Use up to 40 letters, digits, - _ / or .";
            else if (await factory.ScalarAsync<long>("SELECT COUNT(1) FROM inventory_items WHERE org_id = @OrgId AND sku = @Sku AND (@Id IS NULL OR id <> @Id)",
                         new { OrgId = orgId, Sku = sku, Id = id }, ct) > 0)
                errors["sku"] = "Another item already uses this code.";
        }
        if (id is null && request.OpeningQuantity > 0)
        {
            if (request.OpeningStoreId is not { } openingStore || !await StoreExistsAsync(orgId, openingStore, ct))
                errors["openingStoreId"] = "Choose the store for the opening stock.";
        }
        if (request.OpeningQuantity < 0) errors["openingQuantity"] = "Opening stock cannot be negative.";
        if (errors.Count > 0) return ServiceResult<ItemDetail>.Fail("validation", "Please correct the highlighted fields.", 400, errors);

        var itemId = id ?? Guid.NewGuid();
        if (id is { } existing)
        {
            var changed = await factory.ExecuteAsync("""
                UPDATE inventory_items SET sku = COALESCE(@Sku, sku), name = @Name, category = @Category, unit = @Unit, description = @Description,
                       unit_cost = @UnitCost, reorder_level = @ReorderLevel, reorder_qty = @ReorderQty, preferred_vendor_id = @Vendor,
                       photo_file_id = @Photo, active = @Active
                WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL
                """, new
            {
                Sku = string.IsNullOrEmpty(sku) ? null : sku, Name = request.Name.Trim(), Category = Clean(request.Category, 60), Unit = request.Unit.Trim(),
                Description = Clean(request.Description, 1000), request.UnitCost, request.ReorderLevel, request.ReorderQty,
                Vendor = request.PreferredVendorId, Photo = request.PhotoFileId, request.Active, Id = existing, OrgId = orgId
            }, ct);
            if (changed == 0) return ServiceResult<ItemDetail>.Fail("not_found", "Item not found.", 404);
        }
        else
        {
            sku = string.IsNullOrEmpty(sku) ? await numbering.NextAsync(orgId, "inventory_items", "sku", "ITM", 5, false, ct) : sku;
            var opened = await InTransactionAsync(async (db, tx) =>
            {
                await db.ExecuteAsync("""
                    INSERT INTO inventory_items (id, org_id, sku, name, category, unit, description, unit_cost, reorder_level, reorder_qty,
                                                 preferred_vendor_id, photo_file_id, active, created_by)
                    VALUES (@Id, @OrgId, @Sku, @Name, @Category, @Unit, @Description, @UnitCost, @ReorderLevel, @ReorderQty, @Vendor, @Photo, @Active, @User)
                    """, new
                {
                    Id = itemId, OrgId = orgId, Sku = sku, Name = request.Name.Trim(), Category = Clean(request.Category, 60), Unit = request.Unit.Trim(),
                    Description = Clean(request.Description, 1000), request.UnitCost, request.ReorderLevel, request.ReorderQty,
                    Vendor = request.PreferredVendorId, Photo = request.PhotoFileId, request.Active, User = userId
                }, tx);
                if (request.OpeningQuantity > 0)
                    await MoveAsync(db, tx, orgId, itemId, request.OpeningStoreId!.Value, "opening", request.OpeningQuantity, 0, request.UnitCost,
                        null, null, "Opening stock", userId);
            }, ct);
            if (!opened.Ok) return ServiceResult<ItemDetail>.Fail(opened.Code!, opened.Message!, opened.Status ?? 409);
        }
        await audit.WriteAsync(orgId, userId, "inventory", id is null ? "created" : "updated", "inventory_items", itemId,
            $"Item {request.Name.Trim()} saved", ct: ct);
        return await GetItemAsync(orgId, itemId, ct);
    }

    private static string? Clean(string? value, int max)
    {
        var v = value?.Trim();
        return string.IsNullOrEmpty(v) ? null : v.Length > max ? v[..max] : v;
    }

    private async Task<bool> StoreExistsAsync(Guid orgId, Guid storeId, CancellationToken ct) =>
        await factory.ScalarAsync<long>("SELECT COUNT(1) FROM stores WHERE id = @Id AND org_id = @OrgId AND active = 1",
            new { Id = storeId, OrgId = orgId }, ct) > 0;

    /// <summary>Receive stock by hand, correct it after a count, or move it between stores.</summary>
    public async Task<ServiceResult<ItemDetail>> ChangeStockAsync(Guid orgId, Guid itemId, StockChangeRequest request, Guid userId,
        CancellationToken ct = default)
    {
        if (await factory.ScalarAsync<long>("SELECT COUNT(1) FROM inventory_items WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL",
                new { Id = itemId, OrgId = orgId }, ct) == 0)
            return ServiceResult<ItemDetail>.Fail("not_found", "Item not found.", 404);
        if (!await StoreExistsAsync(orgId, request.StoreId, ct)) return ServiceResult<ItemDetail>.Fail("validation", "Choose a store.", 400);
        var note = Clean(request.Note, 400);

        var result = request.Kind switch
        {
            "receipt" when request.Quantity > 0 => await InTransactionAsync((db, tx) =>
                MoveAsync(db, tx, orgId, itemId, request.StoreId, "receipt", request.Quantity, 0, request.UnitCost ?? 0, null, null, note ?? "Received", userId), ct),
            "count" when request.Quantity >= 0 => await InTransactionAsync(async (db, tx) =>
            {
                await db.ExecuteAsync("SELECT id FROM inventory_items WHERE id = @ItemId FOR UPDATE", new { ItemId = itemId }, tx);
                await db.ExecuteAsync("INSERT INTO item_stock (id, org_id, store_id, item_id) VALUES (gen_random_uuid()::text, @OrgId, @StoreId, @ItemId) ON CONFLICT DO NOTHING",
                    new { OrgId = orgId, request.StoreId, ItemId = itemId }, tx);
                var current = await db.ExecuteScalarAsync<decimal>("SELECT on_hand FROM item_stock WHERE store_id = @StoreId AND item_id = @ItemId FOR UPDATE",
                    new { request.StoreId, ItemId = itemId }, tx);
                if (current != request.Quantity)
                    await MoveAsync(db, tx, orgId, itemId, request.StoreId, "adjustment", request.Quantity - current, 0, 0, null, null,
                        note ?? $"Stock count: {current:0.##} → {request.Quantity:0.##}", userId);
            }, ct),
            "transfer" when request.Quantity > 0 && request.ToStoreId is { } to && to != request.StoreId => !await StoreExistsAsync(orgId, to, ct)
                ? ServiceResult.Fail("validation", "Choose the store to move it to.", 400)
                : await InTransactionAsync(async (db, tx) =>
                {
                    await MoveAsync(db, tx, orgId, itemId, request.StoreId, "transfer_out", -request.Quantity, 0, 0, null, null, note ?? "Transfer", userId);
                    await MoveAsync(db, tx, orgId, itemId, to, "transfer_in", request.Quantity, 0, 0, null, null, note ?? "Transfer", userId);
                }, ct),
            _ => ServiceResult.Fail("validation", "Enter a quantity (and for a transfer, a different store).", 400)
        };
        if (!result.Ok) return ServiceResult<ItemDetail>.Fail(result.Code!, result.Message!, result.Status ?? 400);

        if (request.Bin is { } bin)
            await factory.ExecuteAsync("UPDATE item_stock SET bin = @Bin WHERE store_id = @StoreId AND item_id = @ItemId",
                new { Bin = Clean(bin, 40), request.StoreId, ItemId = itemId }, ct);
        await audit.WriteAsync(orgId, userId, "inventory", "updated", "inventory_items", itemId, $"Stock {request.Kind}: {request.Quantity:0.##}", ct: ct);
        return await GetItemAsync(orgId, itemId, ct);
    }

    public async Task<PagedResult<MovementDto>> ListMovementsAsync(Guid orgId, MovementQuery query, CancellationToken ct = default)
    {
        var where = new StringBuilder("m.org_id = @OrgId");
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        if (query.ItemId is { } item) { where.Append(" AND m.item_id = @ItemId"); p.Add("ItemId", item); }
        if (query.StoreId is { } store) { where.Append(" AND m.store_id = @StoreId"); p.Add("StoreId", store); }
        if (!string.IsNullOrWhiteSpace(query.Kind)) { where.Append(" AND m.kind = @Kind"); p.Add("Kind", query.Kind); }
        var pageSize = Math.Clamp(query.PageSize, 5, 200);
        var page = Math.Max(1, query.Page);
        p.Add("Limit", pageSize);
        p.Add("Offset", (page - 1) * pageSize);
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(1) FROM stock_movements m WHERE {where}", p, ct);
        var rows = await factory.QueryAsync<MovementDto>($"""
            SELECT m.id, m.item_id, i.sku, i.name AS item_name, i.unit, m.store_id, s.name AS store_name, m.kind, m.quantity, m.unit_cost,
                   m.balance, m.task_id, t.task_no, m.po_id, po.po_no, m.note, u.full_name AS by_name, m.created_at
            FROM stock_movements m
            JOIN inventory_items i ON i.id = m.item_id
            JOIN stores s ON s.id = m.store_id
            LEFT JOIN maintenance_tasks t ON t.id = m.task_id
            LEFT JOIN purchase_orders po ON po.id = m.po_id
            LEFT JOIN users u ON u.id = m.by_user
            WHERE {where} ORDER BY m.created_at DESC LIMIT @Limit OFFSET @Offset
            """, p, ct);
        return new PagedResult<MovementDto>
        {
            Items = rows.ToList(), Total = (int)total, Page = page, PageSize = pageSize
        };
    }

    // ---------------------------------------------------------------- stores

    public async Task<IReadOnlyList<StoreDto>> StoresAsync(Guid orgId, CancellationToken ct = default) =>
        await factory.QueryAsync<StoreDto>("""
            SELECT st.id, st.code, st.name, st.building_id, b.name AS building_name, st.location, st.active,
                   (SELECT COUNT(1) FROM item_stock s WHERE s.store_id = st.id AND s.on_hand > 0) AS items,
                   (SELECT COALESCE(ROUND(SUM(s.on_hand * i.unit_cost), 2), 0) FROM item_stock s JOIN inventory_items i ON i.id = s.item_id
                     WHERE s.store_id = st.id) AS stock_value
            FROM stores st LEFT JOIN buildings b ON b.id = st.building_id
            WHERE st.org_id = @OrgId ORDER BY st.active DESC, st.name
            """, new { OrgId = orgId }, ct);

    public async Task<ServiceResult<StoreDto>> SaveStoreAsync(Guid orgId, Guid? id, StoreRequest request, Guid userId, CancellationToken ct = default)
    {
        var code = request.Code?.Trim().ToUpperInvariant() ?? string.Empty;
        if (code.Length is 0 or > 20 || string.IsNullOrWhiteSpace(request.Name))
            return ServiceResult<StoreDto>.Fail("validation", "Enter a short code (up to 20 characters) and a name.", 400);
        if (await factory.ScalarAsync<long>("SELECT COUNT(1) FROM stores WHERE org_id = @OrgId AND code = @Code AND (@Id IS NULL OR id <> @Id)",
                new { OrgId = orgId, Code = code, Id = id }, ct) > 0)
            return ServiceResult<StoreDto>.Fail("duplicate", "Another store already uses this code.", 409);
        if (!request.Active && id is { } closing && await factory.ScalarAsync<decimal>(
                "SELECT COALESCE(SUM(on_hand), 0) FROM item_stock WHERE store_id = @Id", new { Id = closing }, ct) > 0)
            return ServiceResult<StoreDto>.Fail("has_stock", "Move or count out the stock before closing this store.", 409);

        if (request.BuildingId is { } building && await factory.ScalarAsync<long>(
                "SELECT COUNT(1) FROM buildings WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL", new { Id = building, OrgId = orgId }, ct) == 0)
            return ServiceResult<StoreDto>.Fail("validation", "Choose a building.", 400);
        var storeId = id ?? Guid.NewGuid();
        var args = new { Id = storeId, OrgId = orgId, Code = code, Name = request.Name.Trim(), request.BuildingId, Location = Clean(request.Location, 200), request.Active };
        if (id is null)
            await factory.ExecuteAsync("INSERT INTO stores (id, org_id, code, name, building_id, location, active) VALUES (@Id, @OrgId, @Code, @Name, @BuildingId, @Location, @Active)", args, ct);
        else if (await factory.ExecuteAsync("UPDATE stores SET code = @Code, name = @Name, building_id = @BuildingId, location = @Location, active = @Active WHERE id = @Id AND org_id = @OrgId", args, ct) == 0)
            return ServiceResult<StoreDto>.Fail("not_found", "Store not found.", 404);
        await audit.WriteAsync(orgId, userId, "inventory", id is null ? "created" : "updated", "stores", storeId, $"Store {code} saved", ct: ct);
        return ServiceResult<StoreDto>.Success((await StoresAsync(orgId, ct)).First(s => s.Id == storeId));
    }

    // ---------------------------------------------------------- KPIs, options

    public async Task<InventoryKpis> KpisAsync(Guid orgId, CancellationToken ct = default) =>
        await factory.QuerySingleAsync<InventoryKpis>("""
            SELECT
              (SELECT COUNT(1) FROM inventory_items WHERE org_id = @OrgId AND deleted_at IS NULL AND active = 1) AS Items,
              (SELECT COUNT(1) FROM inventory_items i LEFT JOIN (SELECT item_id, SUM(on_hand - reserved) AS a FROM item_stock GROUP BY item_id) s ON s.item_id = i.id
                WHERE i.org_id = @OrgId AND i.deleted_at IS NULL AND i.active = 1 AND i.reorder_level > 0 AND COALESCE(s.a, 0) <= i.reorder_level) AS LowStock,
              (SELECT COUNT(1) FROM inventory_items i LEFT JOIN (SELECT item_id, SUM(on_hand - reserved) AS a FROM item_stock GROUP BY item_id) s ON s.item_id = i.id
                WHERE i.org_id = @OrgId AND i.deleted_at IS NULL AND i.active = 1 AND COALESCE(s.a, 0) <= 0) AS OutOfStock,
              (SELECT COALESCE(ROUND(SUM(s.on_hand * i.unit_cost), 2), 0) FROM item_stock s JOIN inventory_items i ON i.id = s.item_id WHERE s.org_id = @OrgId) AS StockValue,
              (SELECT COUNT(1) FROM purchase_orders WHERE org_id = @OrgId AND status IN ('draft','sent','partially_received')) AS OpenPurchaseOrders,
              (SELECT COALESCE(SUM(total), 0) FROM purchase_orders WHERE org_id = @OrgId AND status IN ('sent','partially_received')) AS OpenPurchaseValue,
              (SELECT COUNT(1) FROM purchase_requests WHERE org_id = @OrgId AND status = 'submitted') AS PendingApprovals,
              (SELECT COUNT(1) FROM purchase_requests WHERE org_id = @OrgId AND status = 'draft') AS DraftRequests
            """, new { OrgId = orgId }, ct) ?? new InventoryKpis();

    public async Task<InventoryOptions> OptionsAsync(Guid orgId, CancellationToken ct = default)
    {
        var p = new { OrgId = orgId };
        return new InventoryOptions
        {
            Stores = (await factory.QueryAsync<OptionItem>("SELECT id, name, code AS detail, building_id AS parent_id FROM stores WHERE org_id = @OrgId AND active = 1 ORDER BY name", p, ct)).ToList(),
            Items = (await factory.QueryAsync<OptionItem>("SELECT id, name, CONCAT(sku, ' · ', unit) AS detail FROM inventory_items WHERE org_id = @OrgId AND deleted_at IS NULL AND active = 1 ORDER BY name LIMIT 5000", p, ct)).ToList(),
            Vendors = (await factory.QueryAsync<OptionItem>("SELECT id, name, service_type AS detail FROM vendors WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'active' ORDER BY name", p, ct)).ToList(),
            Buildings = (await factory.QueryAsync<OptionItem>("SELECT id, name, city AS detail FROM buildings WHERE org_id = @OrgId AND deleted_at IS NULL ORDER BY name", p, ct)).ToList(),
            Categories = (await factory.QueryAsync<string>("SELECT DISTINCT category FROM inventory_items WHERE org_id = @OrgId AND deleted_at IS NULL AND category IS NOT NULL ORDER BY category", p, ct)).ToList()
        };
    }

    // ------------------------------------------------- parts on work orders

    public async Task<IReadOnlyList<WorkOrderPartDto>> PartsAsync(Guid orgId, Guid taskId, CancellationToken ct = default) =>
        await factory.QueryAsync<WorkOrderPartDto>("""
            SELECT p.id, p.item_id, i.sku, i.name AS item_name, i.unit, p.store_id, s.name AS store_name, p.quantity, p.issued_qty, p.returned_qty,
                   p.unit_cost, ROUND((p.issued_qty - p.returned_qty) * p.unit_cost, 2) AS cost, p.status
            FROM work_order_parts p JOIN inventory_items i ON i.id = p.item_id JOIN stores s ON s.id = p.store_id
            WHERE p.org_id = @OrgId AND p.task_id = @TaskId AND p.status <> 'cancelled' ORDER BY p.created_at
            """, new { OrgId = orgId, TaskId = taskId }, ct);

    /// <summary>Plans a part for a work order and reserves it in the chosen store.</summary>
    public async Task<ServiceResult> AddPartAsync(Guid orgId, Guid taskId, PartRequest request, Guid userId, CancellationToken ct = default)
    {
        if (await TaskStateAsync(orgId, taskId, ct) is { } refusal) return refusal;
        if (request.Quantity <= 0) return ServiceResult.Fail("validation", "Enter how many are needed.", 400);
        if (!await StoreExistsAsync(orgId, request.StoreId, ct)) return ServiceResult.Fail("validation", "Choose a store.", 400);
        var cost = await factory.QuerySingleAsync<decimal?>("SELECT unit_cost FROM inventory_items WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL AND active = 1",
            new { Id = request.ItemId, OrgId = orgId }, ct);
        if (cost is null) return ServiceResult.Fail("validation", "Choose an item.", 400);
        var result = await InTransactionAsync(async (db, tx) =>
        {
            await MoveAsync(db, tx, orgId, request.ItemId, request.StoreId, "issue", 0, request.Quantity, 0, taskId, null, null, userId);
            await db.ExecuteAsync("""
                INSERT INTO work_order_parts (id, org_id, task_id, item_id, store_id, quantity, unit_cost, status, created_by)
                VALUES (gen_random_uuid()::text, @OrgId, @TaskId, @ItemId, @StoreId, @Qty, @Cost, 'reserved', @User)
                """, new { OrgId = orgId, TaskId = taskId, request.ItemId, request.StoreId, Qty = request.Quantity, Cost = cost, User = userId }, tx);
        }, ct);
        if (result.Ok) await Timeline(orgId, taskId, userId, $"Reserved {request.Quantity:0.##} × {await ItemNameAsync(request.ItemId, ct)}", ct);
        return result;
    }

    /// <summary>Takes the part out of the store (all reserved, or the number actually used; the rest is released).</summary>
    public async Task<ServiceResult> IssuePartAsync(Guid orgId, Guid taskId, Guid partId, decimal? quantity, Guid userId, CancellationToken ct = default)
    {
        var part = await PartAsync(orgId, taskId, partId, ct);
        if (part is null) return ServiceResult.Fail("not_found", "Part not found.", 404);
        if (part.Status != "reserved") return ServiceResult.Fail("state", "This part was already issued.", 409);
        if (await TaskStateAsync(orgId, taskId, ct) is { } refusal) return refusal;
        var used = quantity ?? part.Quantity;
        if (used <= 0) return ServiceResult.Fail("validation", "Enter how many were used.", 400);
        var result = await InTransactionAsync(async (db, tx) =>
        {
            // Release the whole reservation, then take what was used (which may be more than planned, if free stock allows).
            await MoveAsync(db, tx, orgId, part.ItemId, part.StoreId, "issue", -used, -part.Quantity, part.UnitCost, taskId, null,
                $"Issued to work order", userId);
            await db.ExecuteAsync("UPDATE work_order_parts SET issued_qty = @Used, status = 'issued' WHERE id = @Id", new { Used = used, Id = partId }, tx);
        }, ct);
        if (result.Ok)
        {
            await RecalculatePartsCostAsync(orgId, taskId, ct);
            await Timeline(orgId, taskId, userId, $"Issued {used:0.##} × {part.ItemName}", ct);
        }
        return result;
    }

    /// <summary>Puts unused parts back into the store.</summary>
    public async Task<ServiceResult> ReturnPartAsync(Guid orgId, Guid taskId, Guid partId, decimal? quantity, Guid userId, CancellationToken ct = default)
    {
        var part = await PartAsync(orgId, taskId, partId, ct);
        if (part is null) return ServiceResult.Fail("not_found", "Part not found.", 404);
        if (part.Status != "issued") return ServiceResult.Fail("state", "Only issued parts can be returned.", 409);
        var back = quantity ?? (part.IssuedQty - part.ReturnedQty);
        if (back <= 0 || back > part.IssuedQty - part.ReturnedQty)
            return ServiceResult.Fail("validation", $"You can return up to {part.IssuedQty - part.ReturnedQty:0.##}.", 400);
        var result = await InTransactionAsync(async (db, tx) =>
        {
            await MoveAsync(db, tx, orgId, part.ItemId, part.StoreId, "return", back, 0, part.UnitCost, taskId, null, "Returned from work order", userId);
            await db.ExecuteAsync("UPDATE work_order_parts SET returned_qty = returned_qty + @Back, status = CASE WHEN returned_qty + @Back >= issued_qty THEN 'returned' ELSE 'issued' END WHERE id = @Id",
                new { Back = back, Id = partId }, tx);
        }, ct);
        if (result.Ok)
        {
            await RecalculatePartsCostAsync(orgId, taskId, ct);
            await Timeline(orgId, taskId, userId, $"Returned {back:0.##} × {part.ItemName}", ct);
        }
        return result;
    }

    /// <summary>Removes a planned part and frees its reservation.</summary>
    public async Task<ServiceResult> RemovePartAsync(Guid orgId, Guid taskId, Guid partId, Guid userId, CancellationToken ct = default)
    {
        var part = await PartAsync(orgId, taskId, partId, ct);
        if (part is null) return ServiceResult.Fail("not_found", "Part not found.", 404);
        if (part.Status != "reserved") return ServiceResult.Fail("state", "Issued parts are returned, not removed.", 409);
        return await InTransactionAsync(async (db, tx) =>
        {
            await MoveAsync(db, tx, orgId, part.ItemId, part.StoreId, "issue", 0, -part.Quantity, 0, taskId, null, null, userId);
            await db.ExecuteAsync("UPDATE work_order_parts SET status = 'cancelled' WHERE id = @Id", new { Id = partId }, tx);
        }, ct);
    }

    /// <summary>When a work order is completed or cancelled, parts still only reserved are released.</summary>
    public async Task<int> ReleaseReservationsAsync(Guid orgId, Guid taskId, Guid? userId, CancellationToken ct = default)
    {
        var reserved = (await PartsAsync(orgId, taskId, ct)).Where(p => p.Status == "reserved").ToList();
        foreach (var part in reserved)
            await InTransactionAsync(async (db, tx) =>
            {
                await MoveAsync(db, tx, orgId, part.ItemId, part.StoreId, "issue", 0, -part.Quantity, 0, taskId, null, null, userId);
                await db.ExecuteAsync("UPDATE work_order_parts SET status = 'cancelled' WHERE id = @Id", new { part.Id }, tx);
            }, ct);
        return reserved.Count;
    }

    /// <summary>Parts are planned and issued only while the work order is open.</summary>
    private async Task<ServiceResult?> TaskStateAsync(Guid orgId, Guid taskId, CancellationToken ct)
    {
        var status = await factory.ScalarAsync<string>(
            "SELECT status FROM maintenance_tasks WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL", new { Id = taskId, OrgId = orgId }, ct);
        return status switch
        {
            null => ServiceResult.Fail("not_found", "Work order not found.", 404),
            "completed" or "verified" or "cancelled" or "awaiting_approval" => ServiceResult.Fail("state", "Parts can only be added or issued while the work order is open.", 409),
            _ => null
        };
    }

    private async Task<WorkOrderPartDto?> PartAsync(Guid orgId, Guid taskId, Guid partId, CancellationToken ct) =>
        (await PartsAsync(orgId, taskId, ct)).FirstOrDefault(p => p.Id == partId);

    private Task<string?> ItemNameAsync(Guid itemId, CancellationToken ct) =>
        factory.ScalarAsync<string>("SELECT name FROM inventory_items WHERE id = @Id", new { Id = itemId }, ct);

    private Task RecalculatePartsCostAsync(Guid orgId, Guid taskId, CancellationToken ct) =>
        factory.ExecuteAsync("""
            UPDATE maintenance_tasks SET parts_cost = (
              SELECT COALESCE(ROUND(SUM((issued_qty - returned_qty) * unit_cost), 2), 0) FROM work_order_parts
              WHERE task_id = @TaskId AND status IN ('issued','returned'))
            WHERE id = @TaskId AND org_id = @OrgId
            """, new { OrgId = orgId, TaskId = taskId }, ct);

    private Task Timeline(Guid orgId, Guid taskId, Guid? userId, string note, CancellationToken ct) =>
        factory.ExecuteAsync("""
            INSERT INTO maintenance_updates (id, org_id, task_id, note, status_after, by_user, created_at)
            VALUES (gen_random_uuid()::text, @OrgId, @TaskId, @Note, NULL, @User, (NOW() AT TIME ZONE 'UTC'))
            """, new { OrgId = orgId, TaskId = taskId, Note = note, User = userId }, ct);
}
