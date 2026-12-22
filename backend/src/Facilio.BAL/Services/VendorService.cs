using System.Text;
using System.Text.RegularExpressions;
using Dapper;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;

namespace Facilio.BAL.Services;

/// <summary>
/// Vendors, their contracts (AMC, service, supply) and a scorecard built from
/// the work orders given to them and what was bought from them.
/// </summary>
public sealed partial class VendorService(WorkOrderService workOrders, FileService files, AuditService audit, DbConnectionFactory factory)
{
    public static readonly string[] ContractTypes = ["amc", "service", "supply", "other"];
    private const string Closed = "('completed','verified','cancelled')";

    /// <summary>A later contract with the same vendor and title continues this one.</summary>
    private const string Renewed = """
        EXISTS (SELECT 1 FROM amc_contracts n WHERE n.org_id = c.org_id AND n.vendor_id = c.vendor_id AND n.id <> c.id AND n.deleted_at IS NULL
                AND COALESCE(n.title, '') = COALESCE(c.title, '') AND n.start_date > c.start_date)
        """;

    // ------------------------------------------------------------ vendors

    private const string VendorSelect = """
        SELECT v.id, v.name, v.service_type, v.contact_name, v.phone, v.email, v.city, v.status,
               COALESCE(w.open_count, 0) AS open_work_orders, COALESCE(w.done_count, 0) AS completed_work_orders,
               w.on_time_rate, w.average_rating,
               ROUND(COALESCE(w.spend, 0) + COALESCE(po.spend, 0), 2) AS spend,
               COALESCE(c.active_count, 0) AS active_contracts, c.next_end AS next_contract_end
        FROM vendors v
        LEFT JOIN (SELECT vendor_id,
                     SUM((status NOT IN ('completed','verified','cancelled'))::int) AS open_count,
                     SUM((status IN ('completed','verified'))::int) AS done_count,
                     ROUND(100 * SUM((status IN ('completed','verified') AND sla_due_at IS NOT NULL AND completed_at <= sla_due_at)::int)
                           / NULLIF(SUM((status IN ('completed','verified') AND sla_due_at IS NOT NULL)::int), 0), 1) AS on_time_rate,
                     ROUND(AVG(rating), 1) AS average_rating,
                     SUM(CASE WHEN status IN ('completed','verified') AND completed_at >= (NOW() AT TIME ZONE 'UTC') - INTERVAL '12 month' THEN COALESCE(actual_cost, 0) ELSE 0 END) AS spend
                   FROM maintenance_tasks WHERE org_id = @OrgId AND vendor_id IS NOT NULL AND deleted_at IS NULL GROUP BY vendor_id) w ON w.vendor_id = v.id
        LEFT JOIN (SELECT vendor_id, SUM(total) AS spend FROM purchase_orders
                   WHERE org_id = @OrgId AND status IN ('sent','partially_received','received') AND COALESCE(order_date, created_at) >= (NOW() AT TIME ZONE 'UTC')::date - INTERVAL '12 month'
                   GROUP BY vendor_id) po ON po.vendor_id = v.id
        LEFT JOIN (SELECT vendor_id, COUNT(1) AS active_count, MIN(end_date) AS next_end FROM amc_contracts
                   WHERE org_id = @OrgId AND deleted_at IS NULL AND start_date <= @Today AND end_date >= @Today GROUP BY vendor_id) c ON c.vendor_id = v.id
        """;

    public async Task<PagedResult<VendorListItem>> ListAsync(Guid orgId, VendorQuery query, CancellationToken ct = default)
    {
        var where = new StringBuilder("v.org_id = @OrgId AND v.deleted_at IS NULL");
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("Today", await workOrders.OrgTodayAsync(orgId, ct));
        if (query.Status is "active" or "inactive") { where.Append(" AND v.status = @Status"); p.Add("Status", query.Status); }
        if (!string.IsNullOrWhiteSpace(query.ServiceType)) { where.Append(" AND v.service_type = @ServiceType"); p.Add("ServiceType", query.ServiceType.Trim()); }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (v.name ILIKE @Search OR v.service_type ILIKE @Search OR v.contact_name ILIKE @Search OR v.email ILIKE @Search OR v.phone ILIKE @Search OR v.gstin ILIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }
        var order = query.Sort switch
        {
            "spend" => "spend DESC, v.name",
            "score" => "on_time_rate IS NULL, on_time_rate DESC, v.name",
            "open" => "open_work_orders DESC, v.name",
            _ => "v.status, v.name"
        };
        var (page, size) = Paging(query.Page, query.PageSize, p);
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(1) FROM vendors v WHERE {where}", p, ct);
        var rows = await factory.QueryAsync<VendorListItem>($"{VendorSelect} WHERE {where} ORDER BY {order} LIMIT @Limit OFFSET @Offset", p, ct);
        return new PagedResult<VendorListItem> { Items = rows.ToList(), Total = (int)total, Page = page, PageSize = size };
    }

    public async Task<VendorKpis> KpisAsync(Guid orgId, CancellationToken ct = default) =>
        await factory.QuerySingleAsync<VendorKpis>($"""
            SELECT
              (SELECT COUNT(1) FROM vendors WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'active') AS Active,
              (SELECT COUNT(1) FROM amc_contracts WHERE org_id = @OrgId AND deleted_at IS NULL AND start_date <= @Today AND end_date >= @Today) AS ActiveContracts,
              (SELECT COUNT(1) FROM amc_contracts c WHERE c.org_id = @OrgId AND c.deleted_at IS NULL AND c.end_date >= @Today AND c.end_date <= @Today + INTERVAL '60 day'
                 AND NOT {Renewed}) AS ExpiringContracts,
              (SELECT COUNT(1) FROM amc_contracts c WHERE c.org_id = @OrgId AND c.deleted_at IS NULL AND c.end_date < @Today
                 AND NOT {Renewed}) AS ExpiredContracts,
              (SELECT COALESCE(SUM(annual_cost), 0) FROM amc_contracts WHERE org_id = @OrgId AND deleted_at IS NULL AND start_date <= @Today AND end_date >= @Today) AS ContractValue,
              (SELECT COALESCE(SUM(actual_cost), 0) FROM maintenance_tasks WHERE org_id = @OrgId AND vendor_id IS NOT NULL AND deleted_at IS NULL
                 AND status IN ('completed','verified') AND completed_at >= (NOW() AT TIME ZONE 'UTC') - INTERVAL '12 month')
               + (SELECT COALESCE(SUM(total), 0) FROM purchase_orders WHERE org_id = @OrgId AND status IN ('sent','partially_received','received')
                 AND COALESCE(order_date, created_at) >= (NOW() AT TIME ZONE 'UTC')::date - INTERVAL '12 month') AS Spend,
              (SELECT COUNT(1) FROM maintenance_tasks WHERE org_id = @OrgId AND vendor_id IS NOT NULL AND deleted_at IS NULL AND status NOT IN {Closed}) AS OpenWorkOrders
            """, new { OrgId = orgId, Today = await workOrders.OrgTodayAsync(orgId, ct) }, ct) ?? new VendorKpis();

    public async Task<IReadOnlyList<string>> ServiceTypesAsync(Guid orgId, CancellationToken ct = default) =>
        (await factory.QueryAsync<string>("SELECT DISTINCT service_type FROM vendors WHERE org_id = @OrgId AND deleted_at IS NULL AND service_type IS NOT NULL ORDER BY service_type",
            new { OrgId = orgId }, ct)).ToList();

    public async Task<ServiceResult<VendorDetail>> GetAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var detail = await factory.QuerySingleAsync<VendorDetail>("""
            SELECT id, name, service_type, contact_name, phone, email, gstin, address, city, payment_terms, notes, status, created_at
            FROM vendors WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL
            """, new { Id = id, OrgId = orgId }, ct);
        if (detail is null) return ServiceResult<VendorDetail>.Fail("not_found", "Vendor not found.", 404);
        var today = await workOrders.OrgTodayAsync(orgId, ct);
        var p = new { OrgId = orgId, Id = id, Today = today };
        detail.Score = await factory.QuerySingleAsync<VendorScorecard>($"""
            SELECT COUNT(1) AS WorkOrders,
                   COALESCE(SUM((status NOT IN {Closed})::int), 0) AS Open,
                   COALESCE(SUM((status IN ('completed','verified'))::int), 0) AS Completed,
                   COALESCE(SUM((status NOT IN {Closed} AND due_date < @Today)::int), 0) AS Overdue,
                   ROUND(100 * SUM((status IN ('completed','verified') AND sla_due_at IS NOT NULL AND completed_at <= sla_due_at)::int)
                         / NULLIF(SUM((status IN ('completed','verified') AND sla_due_at IS NOT NULL)::int), 0), 1) AS OnTimeRate,
                   ROUND(AVG(rating), 1) AS AverageRating, COUNT(rating) AS Ratings,
                   ROUND(AVG(CASE WHEN status IN ('completed','verified') THEN FLOOR(EXTRACT(EPOCH FROM ((completed_at) - (created_at))) / 60)::bigint / 60 ELSE NULL END), 1) AS AverageHours,
                   COALESCE(SUM(CASE WHEN status IN ('completed','verified') AND completed_at >= (NOW() AT TIME ZONE 'UTC') - INTERVAL '12 month' THEN actual_cost ELSE 0 END), 0) AS WorkOrderSpend,
                   (SELECT COALESCE(SUM(total), 0) FROM purchase_orders WHERE org_id = @OrgId AND vendor_id = @Id
                      AND status IN ('sent','partially_received','received') AND COALESCE(order_date, created_at) >= (NOW() AT TIME ZONE 'UTC')::date - INTERVAL '12 month') AS PurchaseSpend,
                   (SELECT COALESCE(SUM(annual_cost), 0) FROM amc_contracts WHERE org_id = @OrgId AND vendor_id = @Id AND deleted_at IS NULL
                      AND start_date <= @Today AND end_date >= @Today) AS ContractValue
            FROM maintenance_tasks WHERE org_id = @OrgId AND vendor_id = @Id AND deleted_at IS NULL
            """, p, ct) ?? new VendorScorecard();
        detail.Contracts = (await ListContractsAsync(orgId, new ContractQuery { VendorId = id, PageSize = 100 }, ct)).Items;
        detail.WorkOrders = (await factory.QueryAsync<VendorWorkOrder>("""
            SELECT t.id, t.task_no, t.title, t.status, t.priority, b.name AS building_name, t.due_date, t.completed_at,
                   CASE WHEN t.completed_at IS NULL OR t.sla_due_at IS NULL THEN NULL ELSE t.completed_at <= t.sla_due_at END AS on_time, t.rating, t.actual_cost
            FROM maintenance_tasks t LEFT JOIN buildings b ON b.id = t.building_id
            WHERE t.org_id = @OrgId AND t.vendor_id = @Id AND t.deleted_at IS NULL
            ORDER BY t.created_at DESC LIMIT 25
            """, p, ct)).ToList();
        detail.PurchaseOrders = (await factory.QueryAsync<VendorPurchaseOrder>("""
            SELECT id, po_no, status, order_date, total FROM purchase_orders WHERE org_id = @OrgId AND vendor_id = @Id ORDER BY created_at DESC LIMIT 25
            """, p, ct)).ToList();
        detail.Assets = (await factory.QueryAsync<OptionItem>("""
            SELECT a.id, a.name, CONCAT(a.asset_code, ' · ', c.title) AS detail FROM assets a JOIN amc_contracts c ON c.id = a.amc_id
            WHERE a.org_id = @OrgId AND c.vendor_id = @Id AND a.deleted_at IS NULL AND c.deleted_at IS NULL ORDER BY a.name LIMIT 200
            """, p, ct)).ToList();
        return ServiceResult<VendorDetail>.Success(detail);
    }

    public async Task<ServiceResult<VendorDetail>> SaveAsync(Guid orgId, Guid? id, VendorRequest request, Guid userId, CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        var name = request.Name?.Trim() ?? string.Empty;
        if (name.Length is 0 or > 160) errors["name"] = "Enter the vendor's name (up to 160 characters).";
        else if (await factory.ScalarAsync<long>("SELECT COUNT(1) FROM vendors WHERE org_id = @OrgId AND deleted_at IS NULL AND name = @Name AND (@Id IS NULL OR id <> @Id)",
                     new { OrgId = orgId, Name = name, Id = id }, ct) > 0)
            errors["name"] = "A vendor with this name already exists.";
        var email = Clean(request.Email, 160);
        if (email is not null && !EmailPattern().IsMatch(email)) errors["email"] = "Enter a valid email.";
        var phone = Clean(request.Phone, 20);
        if (phone is not null && (phone.Count(char.IsDigit) < 6 || !phone.All(c => char.IsDigit(c) || c is '+' or ' ' or '-' or '(' or ')')))
            errors["phone"] = "Enter a valid phone number (up to 20 characters).";
        var gstin = Clean(request.Gstin, 15)?.ToUpperInvariant();
        if (gstin is not null && !GstinPattern().IsMatch(gstin)) errors["gstin"] = "A GSTIN has 15 characters, like 33AABCU9603R1ZX.";
        if (request.PaymentTerms is < 0 or > 365) errors["paymentTerms"] = "Payment terms are 0 to 365 days.";
        if (request.Status is not ("active" or "inactive")) errors["status"] = "Choose active or inactive.";
        if (errors.Count > 0) return ServiceResult<VendorDetail>.Fail("validation", "Please correct the highlighted fields.", 400, errors);

        if (id is { } existing && request.Status == "inactive")
        {
            var open = await factory.ScalarAsync<long>($"""
                SELECT (SELECT COUNT(1) FROM maintenance_tasks WHERE org_id = @OrgId AND vendor_id = @Id AND deleted_at IS NULL AND status NOT IN {Closed})
                     + (SELECT COUNT(1) FROM purchase_orders WHERE org_id = @OrgId AND vendor_id = @Id AND status IN ('draft','sent','partially_received'))
                """, new { OrgId = orgId, Id = existing }, ct);
            if (open > 0) return ServiceResult<VendorDetail>.Fail("in_use", $"This vendor still has {open} open work order(s) or purchase order(s). Close or reassign them first.", 409);
        }

        var vendorId = id ?? Guid.NewGuid();
        var args = new
        {
            Id = vendorId, OrgId = orgId, Name = name, ServiceType = Clean(request.ServiceType, 60), ContactName = Clean(request.ContactName, 120), Phone = phone,
            Email = email, Gstin = gstin, Address = Clean(request.Address, 300), City = Clean(request.City, 80), request.PaymentTerms,
            Notes = Clean(request.Notes, 4000), request.Status, User = userId
        };
        if (id is null)
            await factory.ExecuteAsync("""
                INSERT INTO vendors (id, org_id, name, service_type, contact_name, phone, email, gstin, address, city, payment_terms, notes, status, created_by)
                VALUES (@Id, @OrgId, @Name, @ServiceType, @ContactName, @Phone, @Email, @Gstin, @Address, @City, @PaymentTerms, @Notes, @Status, @User)
                """, args, ct);
        else if (await factory.ExecuteAsync("""
                     UPDATE vendors SET name = @Name, service_type = @ServiceType, contact_name = @ContactName, phone = @Phone, email = @Email, gstin = @Gstin,
                            address = @Address, city = @City, payment_terms = @PaymentTerms, notes = @Notes, status = @Status
                     WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL
                     """, args, ct) == 0)
            return ServiceResult<VendorDetail>.Fail("not_found", "Vendor not found.", 404);
        await audit.WriteAsync(orgId, userId, "vendors", id is null ? "created" : "updated", "vendors", vendorId, $"Vendor {name} saved", ct: ct);
        return await GetAsync(orgId, vendorId, ct);
    }

    /// <summary>Removes a vendor that was never used; a vendor with history is set inactive instead.</summary>
    public async Task<ServiceResult<bool>> DeleteAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        var used = await factory.ScalarAsync<long>("""
            SELECT (SELECT COUNT(1) FROM maintenance_tasks WHERE org_id = @OrgId AND vendor_id = @Id)
                 + (SELECT COUNT(1) FROM purchase_orders WHERE org_id = @OrgId AND vendor_id = @Id)
                 + (SELECT COUNT(1) FROM amc_contracts WHERE org_id = @OrgId AND vendor_id = @Id AND deleted_at IS NULL)
                 + (SELECT COUNT(1) FROM asset_purchases WHERE org_id = @OrgId AND vendor_id = @Id)
            """, new { OrgId = orgId, Id = id }, ct);
        if (used > 0) return ServiceResult<bool>.Fail("in_use", "This vendor has work orders, orders or contracts. Set it inactive instead, so the history stays.", 409);
        if (await factory.ExecuteAsync("UPDATE vendors SET deleted_at = (NOW() AT TIME ZONE 'UTC') WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL", new { Id = id, OrgId = orgId }, ct) == 0)
            return ServiceResult<bool>.Fail("not_found", "Vendor not found.", 404);
        await audit.WriteAsync(orgId, userId, "vendors", "deleted", "vendors", id, "Vendor deleted", ct: ct);
        return ServiceResult<bool>.Success(true);
    }

    // ---------------------------------------------------------- contracts

    private const string ContractSelect = """
        SELECT c.id, c.vendor_id, v.name AS vendor_name, c.contract_no, c.title, c.contract_type, c.building_id, b.name AS building_name,
               c.start_date, c.end_date, c.annual_cost, c.visits_per_year, c.notice_days, c.auto_renew, c.terms, c.file_id,
               CASE WHEN c.start_date > @Today THEN 'upcoming'
                    WHEN EXISTS (SELECT 1 FROM amc_contracts n WHERE n.org_id = c.org_id AND n.vendor_id = c.vendor_id AND n.id <> c.id AND n.deleted_at IS NULL
                                AND COALESCE(n.title, '') = COALESCE(c.title, '') AND n.start_date > c.start_date) THEN 'renewed'
                    WHEN c.end_date < @Today THEN 'expired'
                    WHEN c.end_date <= @Today + INTERVAL '60 day' THEN 'expiring' ELSE 'active' END AS state,
               ((c.end_date)::date - (@Today)::date) AS days_left,
               c.end_date - (c.notice_days * INTERVAL '1 day') AS notice_by,
               (SELECT COUNT(1) FROM assets a WHERE a.amc_id = c.id AND a.deleted_at IS NULL) AS asset_count
        FROM amc_contracts c
        JOIN vendors v ON v.id = c.vendor_id
        LEFT JOIN buildings b ON b.id = c.building_id
        """;

    public async Task<PagedResult<ContractDto>> ListContractsAsync(Guid orgId, ContractQuery query, CancellationToken ct = default)
    {
        var where = new StringBuilder("c.org_id = @OrgId AND c.deleted_at IS NULL");
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("Today", await workOrders.OrgTodayAsync(orgId, ct));
        if (query.VendorId is { } vendor) { where.Append(" AND c.vendor_id = @VendorId"); p.Add("VendorId", vendor); }
        if (query.BuildingId is { } building) { where.Append(" AND c.building_id = @BuildingId"); p.Add("BuildingId", building); }
        if (ContractTypes.Contains(query.Type)) { where.Append(" AND c.contract_type = @Type"); p.Add("Type", query.Type); }
        switch (query.State)
        {
            case "active": where.Append(" AND c.start_date <= @Today AND c.end_date >= @Today"); break;
            case "expiring": where.Append($" AND c.end_date >= @Today AND c.end_date <= @Today + INTERVAL '60 day' AND NOT {Renewed}"); break;
            case "expired": where.Append($" AND c.end_date < @Today AND NOT {Renewed}"); break;
            case "renewed": where.Append($" AND {Renewed}"); break;
            case "upcoming": where.Append(" AND c.start_date > @Today"); break;
        }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (c.title ILIKE @Search OR c.contract_no ILIKE @Search OR v.name ILIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }
        var (page, size) = Paging(query.Page, query.PageSize, p);
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(1) FROM amc_contracts c JOIN vendors v ON v.id = c.vendor_id WHERE {where}", p, ct);
        var rows = (await factory.QueryAsync<ContractDto>($"""
            SELECT * FROM ({ContractSelect} WHERE {where}) q
            ORDER BY array_position(ARRAY['expiring','active','upcoming','expired'], q.state), q.end_date LIMIT @Limit OFFSET @Offset
            """, p, ct)).ToList();
        foreach (var c in rows) if (c.FileId is { } file) c.FileUrl = files.SignedUrl(orgId, file);
        return new PagedResult<ContractDto> { Items = rows, Total = (int)total, Page = page, PageSize = size };
    }

    public async Task<ServiceResult<ContractDto>> GetContractAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var c = await factory.QuerySingleAsync<ContractDto>($"{ContractSelect} WHERE c.org_id = @OrgId AND c.id = @Id AND c.deleted_at IS NULL",
            new { OrgId = orgId, Id = id, Today = await workOrders.OrgTodayAsync(orgId, ct) }, ct);
        if (c is null) return ServiceResult<ContractDto>.Fail("not_found", "Contract not found.", 404);
        if (c.FileId is { } file) c.FileUrl = files.SignedUrl(orgId, file);
        return ServiceResult<ContractDto>.Success(c);
    }

    public async Task<IReadOnlyList<Guid>> ContractAssetsAsync(Guid orgId, Guid id, CancellationToken ct = default) =>
        (await factory.QueryAsync<Guid>("SELECT id FROM assets WHERE org_id = @OrgId AND amc_id = @Id AND deleted_at IS NULL", new { OrgId = orgId, Id = id }, ct)).ToList();

    public async Task<ServiceResult<ContractDto>> SaveContractAsync(Guid orgId, Guid? id, ContractRequest request, Guid userId, CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        if (await factory.ScalarAsync<long>("SELECT COUNT(1) FROM vendors WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL", new { Id = request.VendorId, OrgId = orgId }, ct) == 0)
            errors["vendorId"] = "Choose a vendor.";
        var title = request.Title?.Trim() ?? string.Empty;
        if (title.Length is 0 or > 160) errors["title"] = "Give the contract a title (up to 160 characters).";
        if (!ContractTypes.Contains(request.ContractType)) errors["contractType"] = "Choose the type of contract.";
        if (request.StartDate == default || request.EndDate == default) errors["endDate"] = "Enter the start and end dates.";
        else if (request.EndDate.Date < request.StartDate.Date) errors["endDate"] = "The end date is before the start date.";
        if (request.AnnualCost < 0) errors["annualCost"] = "The value cannot be negative.";
        if (request.VisitsPerYear is < 0 or > 366) errors["visitsPerYear"] = "Visits per year are 0 to 366.";
        if (request.NoticeDays is < 0 or > 365) errors["noticeDays"] = "Notice is 0 to 365 days.";
        if (request.BuildingId is { } b && await factory.ScalarAsync<long>("SELECT COUNT(1) FROM buildings WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL", new { Id = b, OrgId = orgId }, ct) == 0)
            errors["buildingId"] = "Choose a building.";
        if (request.FileId is { } file && await files.OrgOfAsync(file, ct) != orgId) errors["fileId"] = "Upload the contract again.";
        var assetIds = request.AssetIds.Distinct().ToList();
        if (assetIds.Count > 0 && await factory.ScalarAsync<long>("SELECT COUNT(1) FROM assets WHERE org_id = @OrgId AND deleted_at IS NULL AND id IN @Ids",
                new { OrgId = orgId, Ids = assetIds }, ct) != assetIds.Count)
            errors["assetIds"] = "One of the assets does not exist.";
        var no = Clean(request.ContractNo, 30);
        if (no is not null && await factory.ScalarAsync<long>("SELECT COUNT(1) FROM amc_contracts WHERE org_id = @OrgId AND deleted_at IS NULL AND contract_no = @No AND (@Id IS NULL OR id <> @Id)",
                new { OrgId = orgId, No = no, Id = id }, ct) > 0)
            errors["contractNo"] = "Another contract already has this number.";
        if (errors.Count > 0) return ServiceResult<ContractDto>.Fail("validation", "Please correct the highlighted fields.", 400, errors);

        var contractId = id ?? Guid.NewGuid();
        var args = new
        {
            Id = contractId, OrgId = orgId, request.VendorId, No = no, Title = title, Type = request.ContractType, request.BuildingId,
            Start = request.StartDate.Date, End = request.EndDate.Date, Cost = request.AnnualCost, Visits = request.VisitsPerYear, Notice = request.NoticeDays,
            request.AutoRenew, Terms = Clean(request.Terms, 8000), File = request.FileId, User = userId
        };
        await using var db = await factory.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        if (id is null)
            await db.ExecuteAsync("""
                INSERT INTO amc_contracts (id, org_id, vendor_id, building_id, contract_no, title, contract_type, start_date, end_date, annual_cost,
                                           visits_per_year, notice_days, auto_renew, terms, file_id, created_by)
                VALUES (@Id, @OrgId, @VendorId, @BuildingId, @No, @Title, @Type, @Start, @End, @Cost, @Visits, @Notice, @AutoRenew, @Terms, @File, @User)
                """, args, tx);
        else if (await db.ExecuteAsync("""
                     UPDATE amc_contracts SET vendor_id = @VendorId, building_id = @BuildingId, contract_no = @No, title = @Title, contract_type = @Type,
                            start_date = @Start, end_date = @End, annual_cost = @Cost, visits_per_year = @Visits, notice_days = @Notice,
                            auto_renew = @AutoRenew, terms = @Terms, file_id = @File
                     WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL
                     """, args, tx) == 0)
            return ServiceResult<ContractDto>.Fail("not_found", "Contract not found.", 404);
        // Covered assets: exactly the ones chosen point to this contract.
        await db.ExecuteAsync("UPDATE assets SET amc_id = NULL WHERE org_id = @OrgId AND amc_id = @Id AND id NOT IN @Ids",
            new { OrgId = orgId, Id = contractId, Ids = assetIds.Count > 0 ? assetIds : [Guid.Empty] }, tx);
        if (assetIds.Count > 0)
            await db.ExecuteAsync("UPDATE assets SET amc_id = @Id WHERE org_id = @OrgId AND id IN @Ids", new { OrgId = orgId, Id = contractId, Ids = assetIds }, tx);
        await tx.CommitAsync(ct);
        await audit.WriteAsync(orgId, userId, "vendors", id is null ? "created" : "updated", "amc_contracts", contractId, $"Contract {title} saved", ct: ct);
        return await GetContractAsync(orgId, contractId, ct);
    }

    /// <summary>Renewal: a new contract continuing the old one (the old record stays as history; covered assets move over).</summary>
    public async Task<ServiceResult<ContractDto>> RenewAsync(Guid orgId, Guid id, RenewRequest request, Guid userId, CancellationToken ct = default)
    {
        var old = await GetContractAsync(orgId, id, ct);
        if (!old.Ok) return old;
        var c = old.Value!;
        if (request.EndDate.Date <= c.EndDate.Date) return ServiceResult<ContractDto>.Fail("validation", "The new end date must be after the current one.", 400);
        var renewed = await SaveContractAsync(orgId, null, new ContractRequest
        {
            VendorId = c.VendorId, ContractNo = null, Title = c.Title ?? "Contract", ContractType = c.ContractType, BuildingId = c.BuildingId,
            StartDate = c.EndDate.AddDays(1), EndDate = request.EndDate, AnnualCost = request.AnnualCost ?? c.AnnualCost, VisitsPerYear = c.VisitsPerYear,
            NoticeDays = c.NoticeDays, AutoRenew = c.AutoRenew, Terms = c.Terms, FileId = request.FileId,
            AssetIds = (await ContractAssetsAsync(orgId, id, ct)).ToList()
        }, userId, ct);
        if (renewed.Ok) await audit.WriteAsync(orgId, userId, "vendors", "updated", "amc_contracts", id, $"Contract {c.Title} renewed to {request.EndDate:dd MMM yyyy}", ct: ct);
        return renewed;
    }

    public async Task<ServiceResult<bool>> DeleteContractAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        await using var db = await factory.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        if (await db.ExecuteAsync("UPDATE amc_contracts SET deleted_at = (NOW() AT TIME ZONE 'UTC') WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL", new { Id = id, OrgId = orgId }, tx) == 0)
            return ServiceResult<bool>.Fail("not_found", "Contract not found.", 404);
        await db.ExecuteAsync("UPDATE assets SET amc_id = NULL WHERE org_id = @OrgId AND amc_id = @Id", new { OrgId = orgId, Id = id }, tx);
        await tx.CommitAsync(ct);
        await audit.WriteAsync(orgId, userId, "vendors", "deleted", "amc_contracts", id, "Contract deleted", ct: ct);
        return ServiceResult<bool>.Success(true);
    }

    // ------------------------------------------------------------ helpers

    private static (int Page, int Size) Paging(int page, int pageSize, DynamicParameters p)
    {
        var size = pageSize is 5 or 10 or 20 or 50 or 100 ? pageSize : 20;
        var current = Math.Max(1, page);
        p.Add("Limit", size);
        p.Add("Offset", (current - 1) * size);
        return (current, size);
    }

    private static string? Clean(string? value, int max)
    {
        var v = value?.Trim();
        return string.IsNullOrEmpty(v) ? null : v.Length > max ? v[..max] : v;
    }

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    private static partial Regex EmailPattern();

    [GeneratedRegex(@"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$")]
    private static partial Regex GstinPattern();
}
