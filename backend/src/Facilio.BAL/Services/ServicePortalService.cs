using System.Security.Cryptography;
using Dapper;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

/// <summary>
/// Milestone H — the public tenant service portal. Each building can share a
/// token link (/portal/{token}); anyone can raise a request, which becomes a
/// work order with source "portal" and a matching tenant_requests row. The
/// console inbox lists and resolves those requests.
/// </summary>
public sealed class ServicePortalService(
    CrudRepository<TenantRequest> requests,
    WorkOrderService workOrders,
    FileService files,
    AuditService audit,
    DbConnectionFactory factory)
{
    public static readonly (string Value, string Label)[] Categories =
    [
        ("water", "Water / plumbing"),
        ("electrical", "Electrical"),
        ("hvac", "Air conditioning"),
        ("noise", "Noise"),
        ("parking", "Parking"),
        ("additional_space", "Additional space"),
        ("other", "Something else")
    ];

    public static readonly string[] Statuses = ["open", "in_progress", "resolved", "closed"];
    public static readonly string[] Priorities = ["low", "medium", "high", "critical"];

    private static readonly IReadOnlyList<PortalCategoryOption> CategoryOptions =
        Categories.Select(c => new PortalCategoryOption { Value = c.Value, Label = c.Label }).ToList();

    public static string NewToken() => Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();

    private static bool IsToken(string? token) =>
        token is { Length: 48 } && token.All(c => c is >= '0' and <= '9' or >= 'a' and <= 'f');

    private sealed class BuildingRow
    {
        public Guid Id { get; set; }
        public Guid OrgId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? AddressLine1 { get; set; }
        public string? City { get; set; }
        public string? OrgName { get; set; }
    }

    // --------------------------------------------------------------- public

    public async Task<PortalInfo?> InfoAsync(string token, CancellationToken ct = default)
    {
        if (!IsToken(token)) return null;
        var row = await factory.QuerySingleAsync<BuildingRow>("""
            SELECT b.id, b.org_id, b.name, b.address_line1, b.city, o.name AS org_name
            FROM buildings b JOIN organizations o ON o.id = b.org_id
            WHERE b.portal_token = @Token AND b.deleted_at IS NULL AND b.status = 'active'
            """, new { Token = token }, ct);
        if (row is null) return null;
        return new PortalInfo
        {
            OrgName = row.OrgName ?? string.Empty,
            BuildingName = row.Name,
            Address = string.Join(", ", new[] { row.AddressLine1, row.City }.Where(x => !string.IsNullOrWhiteSpace(x))),
            Categories = CategoryOptions
        };
    }

    /// <summary>Creates a tenant request and the work order that resolves it.</summary>
    public async Task<ServiceResult<PortalRequestResult>> SubmitAsync(string token, PortalRequest request,
        CancellationToken ct = default)
    {
        if (!string.IsNullOrWhiteSpace(request.Website))
            return ServiceResult<PortalRequestResult>.Success(new PortalRequestResult
            {
                Reference = "-", Message = "Thank you, your request has been received."
            });
        if (!IsToken(token)) return ServiceResult<PortalRequestResult>.Fail("not_found", "This link is not valid any more.", 404);

        var building = await factory.QuerySingleAsync<BuildingRow>("""
            SELECT b.id, b.org_id, b.name, b.address_line1, b.city, o.name AS org_name
            FROM buildings b JOIN organizations o ON o.id = b.org_id
            WHERE b.portal_token = @Token AND b.deleted_at IS NULL AND b.status = 'active'
            """, new { Token = token }, ct);
        if (building is null) return ServiceResult<PortalRequestResult>.Fail("not_found", "This link is not valid any more.", 404);

        var category = Categories.Any(c => c.Value == request.Category) ? request.Category : "other";
        var priority = Priorities.Contains(request.Priority) ? request.Priority : "medium";
        var description = request.Description?.Trim() ?? string.Empty;
        if (description.Length < 5)
            return ServiceResult<PortalRequestResult>.Fail("validation", "Tell us what you need help with (a few words).", 400);
        if (description.Length > 2000) description = description[..2000];

        var email = request.Email?.Trim();
        if (!string.IsNullOrEmpty(email) && (email.Length > 160 || !email.Contains('@') || email.Contains(' ')))
            return ServiceResult<PortalRequestResult>.Fail("validation", "Enter a valid email or leave it empty.", 400);
        var phone = request.Phone?.Trim();
        if (!string.IsNullOrEmpty(phone) && phone.Length > 30) phone = phone[..30];

        Guid? attachmentId = null;
        if (request.AttachmentFileId is { } fileId && await files.OrgOfAsync(fileId, ct) == building.OrgId)
            attachmentId = fileId;

        string? spaceCode = null;
        if (request.SpaceId is { } spaceId)
            spaceCode = await factory.ScalarAsync<string?>(
                "SELECT code FROM spaces WHERE id = @Id AND org_id = @OrgId AND building_id = @Building AND deleted_at IS NULL",
                new { Id = spaceId, OrgId = building.OrgId, Building = building.Id }, ct);

        var firstLine = description.Split('\n')[0];
        var label = Categories.First(c => c.Value == category).Label;
        var created = await workOrders.CreateAsync(building.OrgId, null, new WorkOrderCreateRequest
        {
            Title = $"{label}: {(firstLine.Length > 110 ? firstLine[..110] + "…" : firstLine)}",
            Description = description,
            BuildingId = building.Id,
            LocationText = spaceCode,
            MaintenanceType = "repair",
            Category = category,
            Priority = priority,
            Source = "portal",
            RequesterName = Trim(request.Name, 120),
            RequesterEmail = string.IsNullOrEmpty(email) ? null : email,
            RequesterPhone = string.IsNullOrEmpty(phone) ? null : phone
        }, ct);
        if (!created.Ok || created.Value is null)
            return ServiceResult<PortalRequestResult>.Fail(created.Code ?? "failed",
                created.Message ?? "Could not send your request. Please try again.", 400);

        var order = created.Value.Summary;
        var requestId = Guid.NewGuid();
        await requests.InsertAsync(new TenantRequest
        {
            Id = requestId,
            OrgId = building.OrgId,
            BuildingId = building.Id,
            SpaceId = spaceCode is null ? null : request.SpaceId,
            Category = category,
            Source = "portal",
            Priority = priority,
            Description = Trim(description, 2000) ?? description,
            Status = "open",
            ReferenceNo = order.TaskNo,
            RequesterName = Trim(request.Name, 120),
            RequesterEmail = string.IsNullOrEmpty(email) ? null : email,
            RequesterPhone = string.IsNullOrEmpty(phone) ? null : phone,
            AttachmentFileId = attachmentId,
            MaintenanceTaskId = order.Id
        }, ct);
        if (attachmentId is { } attached)
            await workOrders.AttachAsync(building.OrgId, order.Id, attached, "Attached by the requester", null, ct);
        // Link both ways, so finishing or cancelling the work order updates the request.
        await factory.ExecuteAsync("UPDATE maintenance_tasks SET tenant_request_id = @Request WHERE id = @Task AND org_id = @OrgId",
            new { Request = requestId, Task = order.Id, OrgId = building.OrgId }, ct);

        return ServiceResult<PortalRequestResult>.Success(new PortalRequestResult
        {
            Reference = order.TaskNo,
            Message = "Thank you. The building team has your request and will be in touch."
        });
    }

    private sealed class LastChange
    {
        public string? StatusAfter { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    private sealed class StatusRow
    {
        public string ReferenceNo { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string Status { get; set; } = "open";
        public DateTime CreatedAt { get; set; }
        public DateTime? ResolvedAt { get; set; }
        public DateTime? DueDate { get; set; }
        public string? RequesterEmail { get; set; }
        public string? RequesterPhone { get; set; }
        public Guid? MaintenanceTaskId { get; set; }
    }

    /// <summary>
    /// A requester checks their request with its reference and the email or phone
    /// they gave. Only status and dates are returned; a wrong contact looks the
    /// same as an unknown reference, so references cannot be probed.
    /// </summary>
    public async Task<ServiceResult<PortalStatus>> StatusAsync(string token, string reference, string contact, CancellationToken ct = default)
    {
        var notFound = ServiceResult<PortalStatus>.Fail("not_found", "We could not find a request with that number and contact.", 404);
        if (!IsToken(token) || string.IsNullOrWhiteSpace(reference) || string.IsNullOrWhiteSpace(contact)) return notFound;
        var row = await factory.QuerySingleAsync<StatusRow>("""
            SELECT tr.reference_no, tr.category, tr.status, tr.created_at, tr.resolved_at, w.due_date,
                   tr.requester_email, tr.requester_phone, tr.maintenance_task_id
            FROM tenant_requests tr
            JOIN buildings b ON b.id = tr.building_id AND b.portal_token = @Token AND b.deleted_at IS NULL
            LEFT JOIN maintenance_tasks w ON w.id = tr.maintenance_task_id
            WHERE tr.reference_no = @Reference AND tr.deleted_at IS NULL
            LIMIT 1
            """, new { Token = token, Reference = reference.Trim().ToUpperInvariant() }, ct);
        if (row is null || !ContactMatches(row, contact.Trim())) return notFound;

        // The last status change the requester may see (not internal notes).
        var last = row.MaintenanceTaskId is { } task
            ? await factory.QuerySingleAsync<LastChange>("""
                SELECT status_after, created_at FROM maintenance_updates
                WHERE task_id = @Task AND status_after IS NOT NULL ORDER BY created_at DESC LIMIT 1
                """, new { Task = task }, ct)
            : null;
        return ServiceResult<PortalStatus>.Success(new PortalStatus
        {
            Reference = row.ReferenceNo,
            Category = Categories.FirstOrDefault(c => c.Value == row.Category).Label ?? row.Category,
            Status = row.Status,
            CreatedAt = row.CreatedAt,
            ResolvedAt = row.ResolvedAt,
            ScheduledFor = row.Status is "open" or "in_progress" ? row.DueDate : null,
            LastUpdate = last?.StatusAfter switch
            {
                "assigned" => "A technician has been assigned.",
                "in_progress" => "Work has started.",
                "on_hold" => "Work is paused (waiting for parts or access).",
                "completed" or "verified" => "The work is done.",
                "cancelled" => "The request was closed by the building team.",
                null => null,
                _ => "The building team is on it."
            },
            LastUpdateAt = last?.CreatedAt
        });
    }

    private static bool ContactMatches(StatusRow row, string contact)
    {
        if (contact.Contains('@'))
            return string.Equals(row.RequesterEmail?.Trim(), contact, StringComparison.OrdinalIgnoreCase);
        static string Digits(string? v) => new((v ?? string.Empty).Where(char.IsDigit).ToArray());
        var given = Digits(contact);
        var stored = Digits(row.RequesterPhone);
        // Last 10 digits, so +91 98400 11111 matches 9840011111.
        return given.Length >= 6 && stored.Length >= 6 && stored[^Math.Min(10, stored.Length)..] == given[^Math.Min(10, given.Length)..];
    }

    /// <summary>Uploads a photo or document for a public portal request (token-scoped, honeypot not needed).</summary>
    public async Task<ServiceResult<FileUpload>> UploadAttachmentAsync(string token, Stream content, string filename,
        long length, CancellationToken ct = default)
    {
        if (!IsToken(token)) return ServiceResult<FileUpload>.Fail("not_found", "This link is not valid any more.", 404);
        var orgId = await factory.ScalarAsync<Guid?>("""
            SELECT org_id FROM buildings
            WHERE portal_token = @Token AND deleted_at IS NULL AND status = 'active'
            """, new { Token = token }, ct);
        if (orgId is null) return ServiceResult<FileUpload>.Fail("not_found", "This link is not valid any more.", 404);
        return await files.SaveAsync(orgId.Value, null, content, filename, length, ct);
    }

    /// <summary>Returns the building's portal token, creating one the first time it is asked for.</summary>
    public async Task<ServiceResult<PortalLinkDto>> EnsurePortalAsync(Guid orgId, Guid buildingId, Guid userId,
        CancellationToken ct = default)
    {
        var building = await factory.QuerySingleAsync<BuildingRow>("""
            SELECT id, org_id, name FROM buildings
            WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL
            """, new { Id = buildingId, OrgId = orgId }, ct);
        if (building is null) return ServiceResult<PortalLinkDto>.Fail("not_found", "Building not found.", 404);

        var token = await factory.ScalarAsync<string?>(
            "SELECT portal_token FROM buildings WHERE id = @Id AND org_id = @OrgId", new { Id = buildingId, OrgId = orgId }, ct);
        if (string.IsNullOrWhiteSpace(token) || !IsToken(token))
        {
            token = NewToken();
            await factory.ExecuteAsync("UPDATE buildings SET portal_token = @Token WHERE id = @Id AND org_id = @OrgId",
                new { Token = token, Id = buildingId, OrgId = orgId }, ct);
            await audit.WriteAsync(orgId, userId, "maintenance", "updated", "buildings", buildingId,
                $"Service portal link enabled for {building.Name}", ct: ct);
        }
        return ServiceResult<PortalLinkDto>.Success(new PortalLinkDto
        {
            BuildingId = buildingId,
            BuildingName = building.Name,
            Token = token!,
            Path = $"/portal/{token}"
        });
    }

    // --------------------------------------------------------------- console

    public async Task<PagedResult<ServiceRequestListItem>> ListAsync(Guid orgId, ServiceRequestQuery query,
        CancellationToken ct = default)
    {
        var where = new System.Text.StringBuilder("tr.org_id = @OrgId AND tr.deleted_at IS NULL");
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            var statuses = query.Status.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Where(Statuses.Contains).ToArray();
            if (statuses.Length > 0) { where.Append(" AND tr.status IN @Statuses"); p.Add("Statuses", statuses); }
        }
        if (!string.IsNullOrWhiteSpace(query.Category)) { where.Append(" AND tr.category = @Category"); p.Add("Category", query.Category); }
        if (query.BuildingId is { } building) { where.Append(" AND tr.building_id = @BuildingId"); p.Add("BuildingId", building); }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (tr.description ILIKE @Search OR tr.reference_no ILIKE @Search OR tr.requester_name ILIKE @Search OR b.name ILIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }

        var pageSize = query.PageSize is 5 or 10 or 20 or 50 or 100 ? query.PageSize : 20;
        var page = Math.Max(1, query.Page);
        p.Add("Limit", pageSize);
        p.Add("Offset", (page - 1) * pageSize);

        const string from = """
            FROM tenant_requests tr
            LEFT JOIN buildings b ON b.id = tr.building_id
            LEFT JOIN spaces s ON s.id = tr.space_id
            LEFT JOIN maintenance_tasks w ON w.id = tr.maintenance_task_id
            """;
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(1) {from} WHERE {where}", p, ct);
        var rows = await factory.QueryAsync<ServiceRequestListItem>($"""
            SELECT tr.id, tr.reference_no, tr.category, tr.priority, tr.status, tr.source, tr.description,
                   tr.building_id, b.name AS building_name, tr.space_id, s.code AS space_code,
                   tr.requester_name, tr.requester_email, tr.requester_phone,
                   tr.maintenance_task_id, w.task_no AS work_order_no, w.status AS work_order_status,
                   tr.attachment_file_id, tr.created_at, tr.resolved_at
            {from} WHERE {where}
            ORDER BY tr.status IN ('resolved','closed'), tr.created_at DESC LIMIT @Limit OFFSET @Offset
            """, p, ct);
        var items = rows.ToList();
        foreach (var r in items) if (r.AttachmentFileId is { } file) r.AttachmentUrl = files.SignedUrl(orgId, file);
        return new PagedResult<ServiceRequestListItem>
        {
            Items = items, Total = (int)total, Page = page, PageSize = pageSize
        };
    }

    public async Task<ServiceRequestKpis> KpisAsync(Guid orgId, CancellationToken ct = default) =>
        await factory.QuerySingleAsync<ServiceRequestKpis>("""
            SELECT COUNT(1) AS Total,
                   COALESCE(SUM((status = 'open')::int), 0) AS Open,
                   COALESCE(SUM((status = 'in_progress')::int), 0) AS InProgress,
                   COALESCE(SUM((status = 'resolved')::int), 0) AS Resolved
            FROM tenant_requests WHERE org_id = @OrgId AND deleted_at IS NULL
            """, new { OrgId = orgId }, ct) ?? new ServiceRequestKpis();

    public async Task<ServiceResult<ServiceRequestListItem>> GetAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var row = await factory.QuerySingleAsync<ServiceRequestListItem>("""
            SELECT tr.id, tr.reference_no, tr.category, tr.priority, tr.status, tr.source, tr.description,
                   tr.building_id, b.name AS building_name, tr.space_id, s.code AS space_code,
                   tr.requester_name, tr.requester_email, tr.requester_phone,
                   tr.maintenance_task_id, w.task_no AS work_order_no, w.status AS work_order_status,
                   tr.attachment_file_id, tr.created_at, tr.resolved_at
            FROM tenant_requests tr
            LEFT JOIN buildings b ON b.id = tr.building_id
            LEFT JOIN spaces s ON s.id = tr.space_id
            LEFT JOIN maintenance_tasks w ON w.id = tr.maintenance_task_id
            WHERE tr.id = @Id AND tr.org_id = @OrgId AND tr.deleted_at IS NULL
            """, new { Id = id, OrgId = orgId }, ct);
        if (row is null) return ServiceResult<ServiceRequestListItem>.Fail("not_found", "Request not found.", 404);
        if (row.AttachmentFileId is { } file) row.AttachmentUrl = files.SignedUrl(orgId, file);
        return ServiceResult<ServiceRequestListItem>.Success(row);
    }

    public async Task<ServiceResult<ServiceRequestListItem>> SetStatusAsync(Guid orgId, Guid id, string status,
        Guid userId, CancellationToken ct = default)
    {
        if (!Statuses.Contains(status))
            return ServiceResult<ServiceRequestListItem>.Fail("validation", "Choose a valid status.", 400);
        var changed = await factory.ExecuteAsync("""
            UPDATE tenant_requests
            SET status = @Status, resolved_at = CASE WHEN @Status IN ('resolved','closed') THEN (NOW() AT TIME ZONE 'UTC') ELSE NULL END
            WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL
            """, new { Status = status, Id = id, OrgId = orgId }, ct);
        if (changed == 0) return ServiceResult<ServiceRequestListItem>.Fail("not_found", "Request not found.", 404);
        await audit.WriteAsync(orgId, userId, "maintenance", "updated", "tenant_requests", id,
            $"Service request marked {status}", ct: ct);
        return await GetAsync(orgId, id, ct);
    }

    private static string? Trim(string? value, int max) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim()[..Math.Min(max, value.Trim().Length)];
}
