using System.Security.Cryptography;
using System.Text;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

/// <summary>
/// Asset register (AST-01..07): hierarchy, floor-plan pins, meters and
/// readings (which can raise meter-based preventive work), documents,
/// purchases and payments, history and cost, QR labels and the public scan
/// request. Everything is read from MySQL.
/// </summary>
public sealed class AssetService(
    CrudRepository<Asset> assets,
    CrudRepository<AssetMeter> meters,
    CrudRepository<AssetMeterReading> readings,
    CrudRepository<AssetDocument> documents,
    CrudRepository<AssetPurchase> purchases,
    NumberingService numbering,
    WorkOrderService workOrders,
    PreventivePlanService plans,
    FileService files,
    AuditService audit,
    DbConnectionFactory factory)
{
    public static readonly string[] Statuses = ["active", "maintenance", "pending", "inactive", "retired"];
    public static readonly string[] Criticalities = ["low", "medium", "high", "critical"];
    public static readonly string[] DocumentKinds = ["manual", "warranty", "invoice", "certificate", "photo", "drawing", "other"];

    public static string NewQrToken() => Convert.ToHexString(RandomNumberGenerator.GetBytes(12)).ToLowerInvariant();

    // ----------------------------------------------------------------- list

    private const string SelectAsset = """
        SELECT a.id, a.asset_code, a.name, a.parent_id, pa.name AS parent_name,
               (SELECT COUNT(1) FROM assets c WHERE c.parent_id = a.id AND c.deleted_at IS NULL) AS child_count,
               a.category_id, c.name AS category_name, a.building_id, b.name AS building_name,
               a.floor_id, f.label AS floor_label, a.location_text, a.pin_x, a.pin_y, a.brand_model, a.serial_no,
               a.status, a.criticality, a.assigned_to, u.full_name AS assignee_name, a.team_id, tm.name AS team_name,
               a.purchase_date, a.purchase_value, a.warranty_until, a.next_service_due,
               a.amc_id, amc.contract_no AS amc_no, amc.end_date AS amc_ends, a.photo_file_id,
               (SELECT COUNT(1) FROM maintenance_tasks w WHERE w.asset_id = a.id AND w.deleted_at IS NULL
                  AND w.status NOT IN ('completed','verified','cancelled')) AS open_work_orders,
               (SELECT COALESCE(SUM(pp.amount), 0) FROM asset_purchases pp WHERE pp.asset_id = a.id
                  AND pp.deleted_at IS NULL AND pp.payment_status <> 'paid') AS pending_payment,
               a.updated_at
        FROM assets a
        LEFT JOIN assets pa ON pa.id = a.parent_id
        LEFT JOIN asset_categories c ON c.id = a.category_id
        LEFT JOIN buildings b ON b.id = a.building_id
        LEFT JOIN floors f ON f.id = a.floor_id
        LEFT JOIN users u ON u.id = a.assigned_to
        LEFT JOIN maintenance_teams tm ON tm.id = a.team_id
        LEFT JOIN amc_contracts amc ON amc.id = a.amc_id
        """;

    public async Task<PagedResult<AssetListItem>> ListAsync(Guid orgId, AssetQuery query, CancellationToken ct = default)
    {
        var today = await workOrders.OrgTodayAsync(orgId, ct);
        var where = new StringBuilder("a.org_id = @OrgId AND a.deleted_at IS NULL");
        var p = new Dapper.DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("Today", today);

        if (query.BuildingId is { } building) { where.Append(" AND a.building_id = @BuildingId"); p.Add("BuildingId", building); }
        if (query.FloorId is { } floor) { where.Append(" AND a.floor_id = @FloorId"); p.Add("FloorId", floor); }
        if (query.CategoryId is { } category) { where.Append(" AND a.category_id = @CategoryId"); p.Add("CategoryId", category); }
        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            var statuses = query.Status.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Where(Statuses.Contains).ToArray();
            if (statuses.Length > 0) { where.Append(" AND a.status IN @Statuses"); p.Add("Statuses", statuses); }
        }
        else where.Append(" AND a.status <> 'retired'");
        if (query.Criticality is { } crit && Criticalities.Contains(crit)) { where.Append(" AND a.criticality = @Crit"); p.Add("Crit", crit); }
        switch (query.Maintenance)
        {
            case "overdue": where.Append(" AND a.next_service_due < @Today"); break;
            case "service_due": where.Append(" AND a.next_service_due BETWEEN @Today AND (@Today + (7) * INTERVAL '1 day')"); break;
            case "due_soon": where.Append(" AND a.next_service_due > (@Today + (7) * INTERVAL '1 day') AND a.next_service_due <= (@Today + (30) * INTERVAL '1 day')"); break;
            case "up_to_date": where.Append(" AND a.next_service_due > (@Today + (30) * INTERVAL '1 day')"); break;
        }
        switch (query.Payment)
        {
            case "pending":
                where.Append(" AND EXISTS (SELECT 1 FROM asset_purchases x WHERE x.asset_id = a.id AND x.deleted_at IS NULL AND x.payment_status <> 'paid')");
                break;
            case "paid":
                where.Append(" AND EXISTS (SELECT 1 FROM asset_purchases x WHERE x.asset_id = a.id AND x.deleted_at IS NULL)" +
                             " AND NOT EXISTS (SELECT 1 FROM asset_purchases x WHERE x.asset_id = a.id AND x.deleted_at IS NULL AND x.payment_status <> 'paid')");
                break;
        }
        if (query.Warranty == "warranty_30")
            where.Append(" AND a.warranty_until BETWEEN @Today AND (@Today + (30) * INTERVAL '1 day')");
        if (query.Parent == "root") where.Append(" AND a.parent_id IS NULL");
        else if (Guid.TryParse(query.Parent, out var parent)) { where.Append(" AND a.parent_id = @Parent"); p.Add("Parent", parent); }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (a.name ILIKE @Search OR a.asset_code ILIKE @Search OR a.serial_no ILIKE @Search" +
                         " OR a.brand_model ILIKE @Search OR a.location_text ILIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }

        var order = query.Sort switch
        {
            "code" => "a.asset_code",
            "next_service" => "a.next_service_due IS NULL, a.next_service_due",
            "value" => "a.purchase_value DESC",
            "updated" => "a.updated_at DESC",
            _ => "a.name"
        };
        var pageSize = query.PageSize is 5 or 10 or 20 or 50 or 100 ? query.PageSize : 20;
        var page = Math.Max(1, query.Page);
        p.Add("Limit", pageSize);
        p.Add("Offset", (page - 1) * pageSize);

        var from = SelectAsset[SelectAsset.IndexOf("FROM assets a", StringComparison.Ordinal)..];
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(1) {from} WHERE {where}", p, ct);
        var rows = await factory.QueryAsync<AssetListItem>($"{SelectAsset} WHERE {where} ORDER BY {order} LIMIT @Limit OFFSET @Offset", p, ct);
        foreach (var row in rows) row.MaintenanceState = StateOf(row.NextServiceDue, today);
        return new PagedResult<AssetListItem>
        {
            Items = rows.ToList(), Total = (int)total, Page = page, PageSize = pageSize
        };
    }

    public static string StateOf(DateTime? next, DateTime today) => next switch
    {
        null => "none",
        { } d when d.Date < today => "overdue",
        { } d when d.Date <= today.AddDays(7) => "service_due",
        { } d when d.Date <= today.AddDays(30) => "due_soon",
        _ => "up_to_date"
    };

    public async Task<AssetKpis> KpisAsync(Guid orgId, Guid? buildingId, CancellationToken ct = default) =>
        await factory.QuerySingleAsync<AssetKpis>("""
            SELECT COUNT(1) AS Total,
                   COUNT(DISTINCT a.category_id) AS Categories,
                   COALESCE(SUM((a.status = 'active')::int), 0) AS Active,
                   COALESCE(SUM((a.status = 'maintenance'
                      OR EXISTS (SELECT 1 FROM maintenance_tasks w WHERE w.asset_id = a.id AND w.deleted_at IS NULL
                                 AND w.status = 'in_progress'))::int), 0) AS UnderService,
                   COALESCE(SUM((a.warranty_until BETWEEN @Today AND (@Today + (30) * INTERVAL '1 day'))::int), 0) AS WarrantyExpiring30,
                   COALESCE(SUM((a.next_service_due < @Today)::int), 0) AS ServiceOverdue,
                   COALESCE(SUM(a.purchase_value), 0) AS AssetValue,
                   (SELECT COALESCE(SUM(pp.amount), 0) FROM asset_purchases pp JOIN assets x ON x.id = pp.asset_id
                     WHERE pp.org_id = @OrgId AND pp.deleted_at IS NULL AND pp.payment_status <> 'paid' AND x.deleted_at IS NULL
                       AND (@BuildingId IS NULL OR x.building_id = @BuildingId)) AS PaymentPending
            FROM assets a
            WHERE a.org_id = @OrgId AND a.deleted_at IS NULL AND a.status <> 'retired'
              AND (@BuildingId IS NULL OR a.building_id = @BuildingId)
            """, new { OrgId = orgId, BuildingId = buildingId, Today = await workOrders.OrgTodayAsync(orgId, ct) }, ct)
        ?? new AssetKpis();

    public async Task<AssetOptions> OptionsAsync(Guid orgId, CancellationToken ct = default)
    {
        var p = new { OrgId = orgId };
        async Task<IReadOnlyList<OptionItem>> Q(string sql) => (await factory.QueryAsync<OptionItem>(sql, p, ct)).ToList();
        return new AssetOptions
        {
            Buildings = await Q("SELECT id, name, city AS detail FROM buildings WHERE org_id = @OrgId AND deleted_at IS NULL AND archived_at IS NULL ORDER BY name"),
            Floors = await Q("SELECT id, label AS name, CAST(level_no AS TEXT) AS detail, building_id AS parent_id FROM floors WHERE org_id = @OrgId AND deleted_at IS NULL ORDER BY level_no"),
            Categories = await Q("SELECT id, name, CAST(default_service_days AS TEXT) AS detail FROM asset_categories WHERE org_id = @OrgId AND deleted_at IS NULL ORDER BY name"),
            People = await Q("SELECT id, full_name AS name, COALESCE(title, email) AS detail FROM users WHERE org_id = @OrgId AND status = 'active' ORDER BY full_name"),
            Teams = await Q("SELECT id, name, description AS detail FROM maintenance_teams WHERE org_id = @OrgId AND active = 1 ORDER BY name"),
            Vendors = await Q("SELECT id, name, service_type AS detail FROM vendors WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'active' ORDER BY name"),
            Amcs = await Q("SELECT id, contract_no AS name, to_char((end_date), 'YYYY-MM-DD') AS detail FROM amc_contracts WHERE org_id = @OrgId AND deleted_at IS NULL ORDER BY end_date DESC"),
            Assets = await Q("SELECT id, CONCAT(asset_code, ' · ', name) AS name, status AS detail, building_id AS parent_id FROM assets WHERE org_id = @OrgId AND deleted_at IS NULL AND status <> 'retired' ORDER BY asset_code LIMIT 5000")
        };
    }

    // --------------------------------------------------------------- detail

    public async Task<ServiceResult<AssetDetail>> GetAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var row = await factory.QuerySingleAsync<AssetListItem>(
            $"{SelectAsset} WHERE a.org_id = @OrgId AND a.id = @Id AND a.deleted_at IS NULL", new { OrgId = orgId, Id = id }, ct);
        var entity = await assets.GetAsync(orgId, id, ct);
        if (row is null || entity is null) return ServiceResult<AssetDetail>.Fail("not_found", "Asset not found.", 404);
        var today = await workOrders.OrgTodayAsync(orgId, ct);
        row.MaintenanceState = StateOf(row.NextServiceDue, today);

        // Path from the top of the tree down to this asset (cycle-safe, at most 12 levels).
        var path = new List<OptionItem>();
        var cursor = entity.ParentId;
        var seen = new HashSet<Guid> { id };
        while (cursor is { } parentId && path.Count < 12 && seen.Add(parentId))
        {
            var parent = await factory.QuerySingleAsync<OptionItem>(
                "SELECT id, name, asset_code AS detail, parent_id FROM assets WHERE id = @Id AND org_id = @OrgId", new { Id = parentId, OrgId = orgId }, ct);
            if (parent is null) break;
            path.Insert(0, parent);
            cursor = parent.ParentId;
        }

        var children = await ListAsync(orgId, new AssetQuery { Parent = id.ToString(), PageSize = 100, Status = string.Join(',', Statuses) }, ct);
        var history = await workOrders.ListAsync(orgId, new WorkOrderQuery { AssetId = id, PageSize = 50, Sort = "created" },
            new WorkOrderScope(Guid.Empty, "all"), ct);
        var assetPlans = await plans.ListAsync(orgId, new PmPlanQuery { AssetId = id, PageSize = 50 }, ct);
        var cost = await factory.QuerySingleAsync<AssetCostSummary>("""
            SELECT
              (SELECT COALESCE(SUM(amount), 0) FROM asset_purchases WHERE asset_id = @Id AND deleted_at IS NULL) AS Purchase,
              COALESCE(SUM(CASE WHEN status IN ('completed','verified') THEN COALESCE(actual_cost, 0) END), 0) AS Maintenance,
              COALESCE(SUM(labour_cost), 0) AS Labour,
              COUNT(1) AS WorkOrders,
              COALESCE(SUM((status NOT IN ('completed','verified','cancelled'))::int), 0) AS OpenWorkOrders
            FROM maintenance_tasks WHERE org_id = @OrgId AND asset_id = @Id AND deleted_at IS NULL
            """, new { OrgId = orgId, Id = id }, ct) ?? new AssetCostSummary();

        return ServiceResult<AssetDetail>.Success(new AssetDetail
        {
            Asset = row,
            Notes = entity.Notes,
            SpaceId = entity.SpaceId,
            QrToken = entity.QrToken,
            PhotoUrl = entity.PhotoFileId is { } photo ? files.SignedUrl(orgId, photo) : null,
            Path = path,
            Children = children.Items,
            Meters = await MetersAsync(orgId, id, ct),
            Documents = await DocumentsAsync(orgId, id, ct),
            Purchases = (await ListPurchasesAsync(orgId, new PurchaseQuery { PageSize = 100 }, id, ct)).Items,
            WorkOrders = history.Items,
            Plans = assetPlans.Items,
            Cost = cost,
            Parts = await PartsUsedAsync(orgId, id, ct)
        });
    }

    /// <summary>
    /// Parts used on the asset's work orders, per item: quantity issued minus returned,
    /// at the cost booked on the work order. Read-only; stock itself is in Inventory.
    /// </summary>
    private async Task<IReadOnlyList<AssetPartUsed>> PartsUsedAsync(Guid orgId, Guid assetId, CancellationToken ct) =>
        await factory.QueryAsync<AssetPartUsed>("""
            SELECT i.id AS ItemId, i.sku AS Sku, i.name AS Name, i.unit AS Unit,
                   SUM(p.issued_qty - p.returned_qty) AS Quantity,
                   SUM((p.issued_qty - p.returned_qty) * p.unit_cost) AS Cost,
                   COUNT(DISTINCT p.task_id) AS WorkOrders,
                   MAX(p.updated_at) AS LastUsedAt
            FROM work_order_parts p
            JOIN maintenance_tasks t ON t.id = p.task_id AND t.org_id = p.org_id AND t.deleted_at IS NULL
            JOIN inventory_items i ON i.id = p.item_id
            WHERE p.org_id = @OrgId AND t.asset_id = @AssetId AND p.issued_qty > p.returned_qty
            GROUP BY i.id, i.sku, i.name, i.unit
            ORDER BY LastUsedAt DESC
            LIMIT 100
            """, new { OrgId = orgId, AssetId = assetId }, ct);

    private async Task<IReadOnlyList<AssetMeterDto>> MetersAsync(Guid orgId, Guid assetId, CancellationToken ct)
    {
        var list = await factory.QueryAsync<AssetMeterDto>("""
            SELECT id, name, unit, reading_type, latest_value, latest_read_at, active
            FROM asset_meters WHERE org_id = @OrgId AND asset_id = @AssetId ORDER BY name
            """, new { OrgId = orgId, AssetId = assetId }, ct);
        foreach (var meter in list)
        {
            meter.Recent = (await factory.QueryAsync<MeterReadingDto>("""
                SELECT r.id, r.value, r.read_at, r.source, u.full_name AS by_name, r.note
                FROM asset_meter_readings r LEFT JOIN users u ON u.id = r.by_user
                WHERE r.meter_id = @Id ORDER BY r.read_at DESC LIMIT 20
                """, new { meter.Id }, ct)).ToList();
            meter.Plans = (await factory.QueryAsync<MeterPlanDto>("""
                SELECT id, title, meter_interval, meter_next_at, active FROM pm_schedules
                WHERE meter_id = @Id AND trigger_type = 'meter' AND deleted_at IS NULL ORDER BY title
                """, new { meter.Id }, ct)).ToList();
        }
        return list;
    }

    private async Task<IReadOnlyList<AssetDocumentDto>> DocumentsAsync(Guid orgId, Guid assetId, CancellationToken ct)
    {
        var docs = await factory.QueryAsync<AssetDocumentDto>("""
            SELECT d.id, d.file_id, d.kind, d.title, d.expires_on, f.filename, f.mime_type, f.size_bytes, d.created_at
            FROM asset_documents d JOIN files f ON f.id = d.file_id
            WHERE d.org_id = @OrgId AND d.asset_id = @AssetId ORDER BY d.created_at DESC
            """, new { OrgId = orgId, AssetId = assetId }, ct);
        foreach (var doc in docs) doc.Url = files.SignedUrl(orgId, doc.FileId);
        return docs;
    }

    // ----------------------------------------------------------------- save

    public async Task<ServiceResult<AssetDetail>> SaveAsync(Guid orgId, Guid? id, AssetRequest request, Guid userId,
        CancellationToken ct = default)
    {
        Asset? existing = null;
        if (id is { } existingId)
        {
            existing = await assets.GetAsync(orgId, existingId, ct);
            if (existing is null) return ServiceResult<AssetDetail>.Fail("not_found", "Asset not found.", 404);
        }

        var errors = new Dictionary<string, string>();
        if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length > 160) errors["name"] = "Enter a name (up to 160 characters).";
        if (!Statuses.Contains(request.Status)) errors["status"] = "Choose a status.";
        if (!Criticalities.Contains(request.Criticality)) errors["criticality"] = "Choose how critical it is.";
        if (!await ExistsAsync("buildings", request.BuildingId, orgId, ct)) errors["buildingId"] = "Choose a building.";
        if (request.FloorId is { } floor && await factory.ScalarAsync<long>(
                "SELECT COUNT(1) FROM floors WHERE id = @Id AND org_id = @OrgId AND building_id = @Building AND deleted_at IS NULL",
                new { Id = floor, OrgId = orgId, Building = request.BuildingId }, ct) == 0)
            errors["floorId"] = "That floor is not in the chosen building.";
        if (request.CategoryId is { } cat && !await ExistsAsync("asset_categories", cat, orgId, ct)) errors["categoryId"] = "Choose a category.";
        if (request.AmcId is { } amc && !await ExistsAsync("amc_contracts", amc, orgId, ct)) errors["amcId"] = "That AMC contract does not exist.";
        if (request.TeamId is { } team && await factory.ScalarAsync<long>(
                "SELECT COUNT(1) FROM maintenance_teams WHERE id = @Id AND org_id = @OrgId", new { Id = team, OrgId = orgId }, ct) == 0)
            errors["teamId"] = "That team does not exist.";
        if (request.AssignedTo is { } person && await factory.ScalarAsync<long>(
                "SELECT COUNT(1) FROM users WHERE id = @Id AND org_id = @OrgId AND status = 'active'", new { Id = person, OrgId = orgId }, ct) == 0)
            errors["assignedTo"] = "That person is not an active user.";
        if (request.PinX is { } x && (x < 0 || x > 100) || request.PinY is { } y && (y < 0 || y > 100))
            errors["pin"] = "The pin must be inside the floor plan.";
        if (request.PurchaseValue is < 0) errors["purchaseValue"] = "Value cannot be negative.";
        if (request.PhotoFileId is { } photo && await files.OrgOfAsync(photo, ct) != orgId) errors["photoFileId"] = "Upload the photo again.";
        if (request.ParentId is { } parentId)
        {
            if (id == parentId) errors["parentId"] = "An asset cannot be its own parent.";
            else if (!await ExistsAsync("assets", parentId, orgId, ct)) errors["parentId"] = "That parent asset does not exist.";
            else if (id is { } self && await IsDescendantAsync(orgId, parentId, self, ct))
                errors["parentId"] = "That asset sits under this one; choose a different parent.";
        }

        var code = request.AssetCode?.Trim().ToUpperInvariant();
        if (!string.IsNullOrEmpty(code))
        {
            if (code.Length > 24 || !code.All(c => char.IsLetterOrDigit(c) || c is '-' or '_' or '/'))
                errors["assetCode"] = "Use up to 24 letters, digits, - _ or /.";
            else if (await factory.ScalarAsync<long>(
                         "SELECT COUNT(1) FROM assets WHERE org_id = @OrgId AND asset_code = @Code AND (@Id IS NULL OR id <> @Id)",
                         new { OrgId = orgId, Code = code, Id = id }, ct) > 0)
                errors["assetCode"] = "Another asset already uses this ID.";
        }
        if (errors.Count > 0)
            return ServiceResult<AssetDetail>.Fail("validation", "Please correct the highlighted fields.", 400, errors);

        var asset = existing ?? new Asset
        {
            Id = Guid.NewGuid(), OrgId = orgId, CreatedBy = userId, QrToken = NewQrToken(),
            AssetCode = string.IsNullOrEmpty(code) ? await numbering.NextAsync(orgId, "assets", "asset_code", "AST", 4, false, ct) : code
        };
        if (existing is not null && !string.IsNullOrEmpty(code)) asset.AssetCode = code;
        asset.Name = request.Name.Trim();
        asset.ParentId = request.ParentId;
        asset.CategoryId = request.CategoryId;
        asset.BuildingId = request.BuildingId;
        asset.FloorId = request.FloorId;
        asset.SpaceId = request.SpaceId;
        asset.LocationText = request.LocationText?.Trim();
        asset.PinX = request.FloorId is null ? null : request.PinX;
        asset.PinY = request.FloorId is null ? null : request.PinY;
        asset.BrandModel = request.BrandModel?.Trim();
        asset.SerialNo = request.SerialNo?.Trim();
        asset.Status = request.Status;
        asset.Criticality = request.Criticality;
        asset.AssignedTo = request.AssignedTo;
        asset.TeamId = request.TeamId;
        asset.PurchaseDate = request.PurchaseDate?.Date;
        asset.PurchaseValue = request.PurchaseValue;
        asset.WarrantyUntil = request.WarrantyUntil?.Date;
        asset.AmcId = request.AmcId;
        asset.PhotoFileId = request.PhotoFileId;
        asset.Notes = request.Notes?.Trim();

        if (existing is null) await assets.InsertAsync(asset, ct);
        else await assets.UpdateAsync(asset, ct);
        await audit.WriteAsync(orgId, userId, "assets", existing is null ? "created" : "updated", "assets", asset.Id,
            $"Asset {asset.AssetCode} {asset.Name} saved", ct: ct);
        return await GetAsync(orgId, asset.Id, ct);
    }

    private async Task<bool> ExistsAsync(string table, Guid id, Guid orgId, CancellationToken ct) =>
        await factory.ScalarAsync<long>($"SELECT COUNT(1) FROM {table} WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL",
            new { Id = id, OrgId = orgId }, ct) > 0;

    /// <summary>True when <paramref name="candidate"/> sits somewhere under <paramref name="ancestor"/>.</summary>
    private async Task<bool> IsDescendantAsync(Guid orgId, Guid candidate, Guid ancestor, CancellationToken ct)
    {
        var cursor = (Guid?)candidate;
        for (var depth = 0; cursor is { } current && depth < 50; depth++)
        {
            if (current == ancestor) return true;
            cursor = await factory.QuerySingleAsync<Guid?>("SELECT parent_id FROM assets WHERE id = @Id AND org_id = @OrgId",
                new { Id = current, OrgId = orgId }, ct);
        }
        return false;
    }

    public async Task<ServiceResult> DeleteAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        var asset = await assets.GetAsync(orgId, id, ct);
        if (asset is null) return ServiceResult.Fail("not_found", "Asset not found.", 404);
        if (await factory.ScalarAsync<long>("SELECT COUNT(1) FROM assets WHERE parent_id = @Id AND deleted_at IS NULL", new { Id = id }, ct) > 0)
            return ServiceResult.Fail("has_children", "Move or delete the assets under this one first.", 409);
        if (await factory.ScalarAsync<long>(
                "SELECT COUNT(1) FROM maintenance_tasks WHERE asset_id = @Id AND deleted_at IS NULL AND status NOT IN ('completed','verified','cancelled')",
                new { Id = id }, ct) > 0)
            return ServiceResult.Fail("open_work", "Close or cancel its open work orders first, or mark the asset retired.", 409);
        await assets.SoftDeleteAsync(orgId, id, ct);
        await factory.ExecuteAsync("UPDATE pm_schedules SET active = 0 WHERE asset_id = @Id", new { Id = id }, ct);
        await audit.WriteAsync(orgId, userId, "assets", "deleted", "assets", id, $"Asset {asset.AssetCode} deleted", ct: ct);
        return ServiceResult.Success();
    }

    /// <summary>Issues a new QR token; labels printed before stop working.</summary>
    public async Task<ServiceResult<AssetDetail>> RegenerateQrAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        var asset = await assets.GetAsync(orgId, id, ct);
        if (asset is null) return ServiceResult<AssetDetail>.Fail("not_found", "Asset not found.", 404);
        asset.QrToken = NewQrToken();
        await assets.UpdateAsync(asset, ct);
        await audit.WriteAsync(orgId, userId, "assets", "updated", "assets", id, $"QR label of {asset.AssetCode} replaced", ct: ct);
        return await GetAsync(orgId, id, ct);
    }

    // --------------------------------------------------------------- meters

    public async Task<ServiceResult<AssetDetail>> SaveMeterAsync(Guid orgId, Guid assetId, Guid? meterId, MeterRequest request,
        CancellationToken ct = default)
    {
        if (!await assets.ExistsAsync(orgId, assetId, ct)) return ServiceResult<AssetDetail>.Fail("not_found", "Asset not found.", 404);
        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Unit))
            return ServiceResult<AssetDetail>.Fail("validation", "Enter the meter name and unit (e.g. Running hours, h).", 400);
        if (request.ReadingType is not ("cumulative" or "gauge"))
            return ServiceResult<AssetDetail>.Fail("validation", "Choose cumulative or gauge.", 400);

        if (meterId is { } existingId)
        {
            var meter = await meters.GetAsync(orgId, existingId, ct);
            if (meter is null || meter.AssetId != assetId) return ServiceResult<AssetDetail>.Fail("not_found", "Meter not found.", 404);
            meter.Name = request.Name.Trim(); meter.Unit = request.Unit.Trim(); meter.ReadingType = request.ReadingType; meter.Active = request.Active;
            await meters.UpdateAsync(meter, ct);
        }
        else
        {
            await meters.InsertAsync(new AssetMeter
            {
                Id = Guid.NewGuid(), OrgId = orgId, AssetId = assetId, Name = request.Name.Trim(), Unit = request.Unit.Trim(),
                ReadingType = request.ReadingType, Active = request.Active
            }, ct);
        }
        return await GetAsync(orgId, assetId, ct);
    }

    public async Task<ServiceResult<AssetDetail>> DeleteMeterAsync(Guid orgId, Guid assetId, Guid meterId, CancellationToken ct = default)
    {
        var meter = await meters.GetAsync(orgId, meterId, ct);
        if (meter is null || meter.AssetId != assetId) return ServiceResult<AssetDetail>.Fail("not_found", "Meter not found.", 404);
        // Plans that counted this meter are paused and turned back into calendar plans.
        await factory.ExecuteAsync("""
            UPDATE pm_schedules SET active = 0, trigger_type = 'time', meter_id = NULL, meter_interval = NULL, meter_next_at = NULL, next_due = NULL
            WHERE meter_id = @Id
            """, new { Id = meterId }, ct);
        await factory.ExecuteAsync("DELETE FROM asset_meters WHERE id = @Id AND org_id = @OrgId", new { Id = meterId, OrgId = orgId }, ct);
        return await GetAsync(orgId, assetId, ct);
    }

    /// <summary>
    /// Records a reading. Cumulative meters cannot go down. Meter-based
    /// preventive plans whose threshold is reached raise a work order now.
    /// </summary>
    public async Task<ServiceResult<ReadingResult>> RecordReadingAsync(Guid orgId, Guid meterId, ReadingRequest request, Guid? userId,
        string source = "manual", CancellationToken ct = default)
    {
        var meter = await meters.GetAsync(orgId, meterId, ct);
        if (meter is null) return ServiceResult<ReadingResult>.Fail("not_found", "Meter not found.", 404);
        if (!meter.Active) return ServiceResult<ReadingResult>.Fail("inactive", "This meter is switched off.", 409);
        var readAt = request.ReadAt?.ToUniversalTime() ?? DateTime.UtcNow;
        if (readAt > DateTime.UtcNow.AddMinutes(5))
            return ServiceResult<ReadingResult>.Fail("validation", "The reading time is in the future.", 400);
        if (request.Value is < -1_000_000_000 or > 1_000_000_000_000)
            return ServiceResult<ReadingResult>.Fail("validation", "That value is out of range.", 400);
        if (meter.ReadingType == "cumulative" && meter.LatestValue is { } latest && meter.LatestReadAt is { } latestAt)
        {
            if (readAt >= latestAt && request.Value < latest)
                return ServiceResult<ReadingResult>.Fail("validation",
                    $"This meter only counts up: the last reading was {latest:0.##} {meter.Unit}.", 400);
            if (readAt < latestAt)
                return ServiceResult<ReadingResult>.Fail("validation", "A later reading already exists; enter readings in order.", 400);
        }

        await readings.InsertAsync(new AssetMeterReading
        {
            Id = Guid.NewGuid(), OrgId = orgId, MeterId = meterId, Value = request.Value, ReadAt = readAt,
            Source = source, ByUser = userId, Note = request.Note?.Trim()
        }, ct);
        if (meter.LatestReadAt is null || readAt >= meter.LatestReadAt)
        {
            meter.LatestValue = request.Value;
            meter.LatestReadAt = readAt;
            await meters.UpdateAsync(meter, ct);
        }

        var raised = await plans.RaiseForMeterAsync(orgId, meterId, request.Value, userId, ct);
        var detail = (await MetersAsync(orgId, meter.AssetId, ct)).First(m => m.Id == meterId);
        return ServiceResult<ReadingResult>.Success(new ReadingResult { Meter = detail, RaisedWorkOrders = raised });
    }

    // ------------------------------------------------------------ documents

    public async Task<ServiceResult<AssetDetail>> AddDocumentAsync(Guid orgId, Guid assetId, DocumentRequest request, Guid userId,
        CancellationToken ct = default)
    {
        if (!await assets.ExistsAsync(orgId, assetId, ct)) return ServiceResult<AssetDetail>.Fail("not_found", "Asset not found.", 404);
        if (!DocumentKinds.Contains(request.Kind)) return ServiceResult<AssetDetail>.Fail("validation", "Choose a document type.", 400);
        var file = await factory.QuerySingleAsync<StoredFile>("SELECT * FROM files WHERE id = @Id AND org_id = @OrgId",
            new { Id = request.FileId, OrgId = orgId }, ct);
        if (file is null) return ServiceResult<AssetDetail>.Fail("validation", "Upload the file again.", 400);
        await documents.InsertAsync(new AssetDocument
        {
            Id = Guid.NewGuid(), OrgId = orgId, AssetId = assetId, FileId = file.Id, Kind = request.Kind, CreatedBy = userId,
            Title = string.IsNullOrWhiteSpace(request.Title) ? file.Filename : request.Title.Trim()[..Math.Min(160, request.Title.Trim().Length)],
            ExpiresOn = request.ExpiresOn?.Date
        }, ct);
        if (request.Kind == "photo" && FileService.IsImage(file.MimeType))
            await factory.ExecuteAsync("UPDATE assets SET photo_file_id = COALESCE(photo_file_id, @File) WHERE id = @Id",
                new { File = file.Id, Id = assetId }, ct);
        return await GetAsync(orgId, assetId, ct);
    }

    public async Task<ServiceResult<AssetDetail>> RemoveDocumentAsync(Guid orgId, Guid assetId, Guid documentId, CancellationToken ct = default)
    {
        await factory.ExecuteAsync("DELETE FROM asset_documents WHERE id = @Id AND asset_id = @AssetId AND org_id = @OrgId",
            new { Id = documentId, AssetId = assetId, OrgId = orgId }, ct);
        return await GetAsync(orgId, assetId, ct);
    }

    // ------------------------------------------------------------ purchases

    public async Task<PagedResult<AssetPurchaseDto>> ListPurchasesAsync(Guid orgId, PurchaseQuery query, Guid? assetId = null,
        CancellationToken ct = default)
    {
        var where = new StringBuilder("pp.org_id = @OrgId AND pp.deleted_at IS NULL AND a.deleted_at IS NULL");
        var p = new Dapper.DynamicParameters();
        p.Add("OrgId", orgId);
        if (assetId is { } asset) { where.Append(" AND pp.asset_id = @AssetId"); p.Add("AssetId", asset); }
        if (query.Payment is "paid" or "pending") { where.Append(" AND pp.payment_status = @Payment"); p.Add("Payment", query.Payment); }
        if (query.VendorId is { } vendor) { where.Append(" AND pp.vendor_id = @VendorId"); p.Add("VendorId", vendor); }
        if (query.BuildingId is { } building) { where.Append(" AND a.building_id = @BuildingId"); p.Add("BuildingId", building); }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (a.name ILIKE @Search OR a.asset_code ILIKE @Search OR v.name ILIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }
        var pageSize = query.PageSize is 5 or 10 or 20 or 50 or 100 ? query.PageSize : 20;
        var page = Math.Max(1, query.Page);
        p.Add("Limit", pageSize);
        p.Add("Offset", (page - 1) * pageSize);
        const string from = "FROM asset_purchases pp JOIN assets a ON a.id = pp.asset_id LEFT JOIN vendors v ON v.id = pp.vendor_id";
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(1) {from} WHERE {where}", p, ct);
        var rows = await factory.QueryAsync<AssetPurchaseDto>($"""
            SELECT pp.id, pp.asset_id, a.asset_code, a.name AS asset_name, pp.vendor_id, v.name AS vendor_name, pp.amount,
                   pp.payment_status, pp.paid_on, pp.invoice_file_id, pp.created_at
            {from} WHERE {where}
            ORDER BY pp.payment_status = 'paid', pp.created_at DESC LIMIT @Limit OFFSET @Offset
            """, p, ct);
        foreach (var row in rows)
            if (row.InvoiceFileId is { } invoice) row.InvoiceUrl = files.SignedUrl(orgId, invoice);
        return new PagedResult<AssetPurchaseDto>
        {
            Items = rows.ToList(), Total = (int)total, Page = page, PageSize = pageSize
        };
    }

    public async Task<ServiceResult<AssetPurchaseDto>> SavePurchaseAsync(Guid orgId, Guid? id, PurchaseRequest request, Guid userId,
        CancellationToken ct = default)
    {
        if (!await assets.ExistsAsync(orgId, request.AssetId, ct)) return ServiceResult<AssetPurchaseDto>.Fail("validation", "Choose an asset.", 400);
        if (request.Amount <= 0) return ServiceResult<AssetPurchaseDto>.Fail("validation", "Enter the amount.", 400);
        if (request.PaymentStatus is not ("pending" or "paid"))
            return ServiceResult<AssetPurchaseDto>.Fail("validation", "Choose pending or paid.", 400);
        if (request.VendorId is { } vendor && !await ExistsAsync("vendors", vendor, orgId, ct))
            return ServiceResult<AssetPurchaseDto>.Fail("validation", "That vendor does not exist.", 400);
        if (request.InvoiceFileId is { } invoice && await files.OrgOfAsync(invoice, ct) != orgId)
            return ServiceResult<AssetPurchaseDto>.Fail("validation", "Upload the invoice again.", 400);

        AssetPurchase purchase;
        if (id is { } existingId)
        {
            var found = await purchases.GetAsync(orgId, existingId, ct);
            if (found is null) return ServiceResult<AssetPurchaseDto>.Fail("not_found", "Purchase not found.", 404);
            purchase = found;
        }
        else purchase = new AssetPurchase { Id = Guid.NewGuid(), OrgId = orgId, CreatedBy = userId };

        purchase.AssetId = request.AssetId;
        purchase.VendorId = request.VendorId;
        purchase.Amount = request.Amount;
        purchase.PaymentStatus = request.PaymentStatus;
        purchase.PaidOn = request.PaymentStatus == "paid" ? (request.PaidOn ?? DateTime.UtcNow).Date : request.PaidOn?.Date;
        purchase.InvoiceFileId = request.InvoiceFileId ?? purchase.InvoiceFileId;
        if (id is null) await purchases.InsertAsync(purchase, ct);
        else await purchases.UpdateAsync(purchase, ct);
        await audit.WriteAsync(orgId, userId, "assets", id is null ? "created" : "updated", "asset_purchases", purchase.Id,
            $"Purchase of ₹{purchase.Amount:N0} ({purchase.PaymentStatus})", ct: ct);
        var list = await ListPurchasesAsync(orgId, new PurchaseQuery { PageSize = 100 }, purchase.AssetId, ct);
        return ServiceResult<AssetPurchaseDto>.Success(list.Items.First(x => x.Id == purchase.Id));
    }

    // ----------------------------------------------------------- floor plans

    public async Task<ServiceResult<FloorPlanDto>> FloorPlanAsync(Guid orgId, Guid floorId, CancellationToken ct = default)
    {
        var floor = await factory.QuerySingleAsync<FloorPlanDto>(
            "SELECT id AS floor_id, label, building_id, plan_file_id FROM floors WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL",
            new { Id = floorId, OrgId = orgId }, ct);
        if (floor is null) return ServiceResult<FloorPlanDto>.Fail("not_found", "Floor not found.", 404);
        if (floor.PlanFileId is { } plan) floor.PlanUrl = files.SignedUrl(orgId, plan);
        floor.Assets = (await ListAsync(orgId, new AssetQuery { FloorId = floorId, PageSize = 100, Status = string.Join(',', Statuses) }, ct))
            .Items.Where(a => a.PinX is not null && a.PinY is not null).ToList();
        return ServiceResult<FloorPlanDto>.Success(floor);
    }

    public async Task<ServiceResult<FloorPlanDto>> SetFloorPlanAsync(Guid orgId, Guid floorId, Guid fileId, Guid userId,
        CancellationToken ct = default)
    {
        var mime = await factory.ScalarAsync<string>("SELECT mime_type FROM files WHERE id = @Id AND org_id = @OrgId",
            new { Id = fileId, OrgId = orgId }, ct);
        if (mime is null || !FileService.IsImage(mime))
            return ServiceResult<FloorPlanDto>.Fail("validation", "Upload the floor plan as an image (PNG, JPG or WEBP).", 400);
        var changed = await factory.ExecuteAsync("UPDATE floors SET plan_file_id = @File WHERE id = @Id AND org_id = @OrgId",
            new { File = fileId, Id = floorId, OrgId = orgId }, ct);
        if (changed == 0) return ServiceResult<FloorPlanDto>.Fail("not_found", "Floor not found.", 404);
        await audit.WriteAsync(orgId, userId, "assets", "updated", "floors", floorId, "Floor plan uploaded", ct: ct);
        return await FloorPlanAsync(orgId, floorId, ct);
    }

    // ------------------------------------------------------- public QR scan

    public async Task<PublicAssetInfo?> PublicInfoAsync(string token, CancellationToken ct = default)
    {
        if (!IsToken(token)) return null;
        return await factory.QuerySingleAsync<PublicAssetInfo>("""
            SELECT a.name, a.asset_code, b.name AS building_name, f.label AS floor_label, a.location_text, o.name AS org_name,
                   (SELECT COUNT(1) FROM maintenance_tasks w WHERE w.asset_id = a.id AND w.deleted_at IS NULL
                      AND w.status NOT IN ('completed','verified','cancelled')) AS open_requests
            FROM assets a JOIN organizations o ON o.id = a.org_id
            LEFT JOIN buildings b ON b.id = a.building_id LEFT JOIN floors f ON f.id = a.floor_id
            WHERE a.qr_token = @Token AND a.deleted_at IS NULL AND a.status <> 'retired'
            """, new { Token = token }, ct);
    }

    /// <summary>Signed-in staff scanning a label land on the asset itself.</summary>
    public async Task<Guid?> AssetIdForTokenAsync(Guid orgId, string token, CancellationToken ct = default) =>
        IsToken(token)
            ? await factory.QuerySingleAsync<Guid?>("SELECT id FROM assets WHERE qr_token = @Token AND org_id = @OrgId AND deleted_at IS NULL",
                new { Token = token, OrgId = orgId }, ct)
            : null;

    /// <summary>Someone scanned the label and reported a problem: a work order with source "qr".</summary>
    public async Task<ServiceResult<PublicRequestResult>> PublicRequestAsync(string token, PublicRequest request, CancellationToken ct = default)
    {
        if (!string.IsNullOrEmpty(request.Website))
            return ServiceResult<PublicRequestResult>.Success(new PublicRequestResult { Reference = "-", Message = "Thank you." });
        if (!IsToken(token)) return ServiceResult<PublicRequestResult>.Fail("not_found", "This label is not valid any more.", 404);
        var asset = await factory.QuerySingleAsync<Asset>(
            "SELECT * FROM assets WHERE qr_token = @Token AND deleted_at IS NULL AND status <> 'retired'", new { Token = token }, ct);
        if (asset is null) return ServiceResult<PublicRequestResult>.Fail("not_found", "This label is not valid any more.", 404);

        var description = request.Description?.Trim() ?? string.Empty;
        if (description.Length < 5) return ServiceResult<PublicRequestResult>.Fail("validation", "Tell us what is wrong (a few words).", 400);
        if (description.Length > 2000) description = description[..2000];
        var email = request.Email?.Trim();
        if (!string.IsNullOrEmpty(email) && (email.Length > 160 || !email.Contains('@') || email.Contains(' ')))
            return ServiceResult<PublicRequestResult>.Fail("validation", "Enter a valid email or leave it empty.", 400);

        var firstLine = description.Split('\n')[0];
        // A person who has left must not block the request: it then goes to the team only.
        var assignee = asset.AssignedTo is { } person && await factory.ScalarAsync<long>(
            "SELECT COUNT(1) FROM users WHERE id = @Id AND status = 'active'", new { Id = person }, ct) > 0 ? asset.AssignedTo : null;
        var result = await workOrders.CreateAsync(asset.OrgId, null, new WorkOrderCreateRequest
        {
            Title = $"{asset.Name}: {(firstLine.Length > 120 ? firstLine[..120] + "…" : firstLine)}",
            Description = description,
            BuildingId = asset.BuildingId,
            AssetId = asset.Id,
            LocationText = asset.LocationText,
            MaintenanceType = "repair",
            Priority = asset.Criticality is "critical" or "high" ? "high" : "medium",
            Source = "qr",
            AssignedTo = assignee,
            TeamId = asset.TeamId,
            RequesterName = string.IsNullOrWhiteSpace(request.Name) ? null : request.Name.Trim()[..Math.Min(120, request.Name.Trim().Length)],
            RequesterEmail = string.IsNullOrEmpty(email) ? null : email,
            RequesterPhone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim()[..Math.Min(30, request.Phone.Trim().Length)]
        }, ct);
        if (!result.Ok) return ServiceResult<PublicRequestResult>.Fail(result.Code ?? "failed", result.Message ?? "Could not send the request.", 400);
        return ServiceResult<PublicRequestResult>.Success(new PublicRequestResult
        {
            Reference = result.Value!.Summary.TaskNo,
            Message = "Thank you. The maintenance team has your request."
        });
    }

    private static bool IsToken(string? token) =>
        token is { Length: 24 } && token.All(c => c is >= '0' and <= '9' or >= 'a' and <= 'f');
}
