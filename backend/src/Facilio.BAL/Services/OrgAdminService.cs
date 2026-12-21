using System.Globalization;
using System.Net;
using System.Text.RegularExpressions;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;

namespace Facilio.BAL.Services;

/// <summary>
/// Settings › Organisation (milestone L, V053): product modules on or off,
/// document number formats and branding. Module switches act through
/// AuthRepository (permissions of a switched-off module count for nobody), so the
/// menu, the route guard and the API follow without further code.
/// </summary>
public sealed partial class OrgAdminService(DbConnectionFactory factory, FileService files, AuditService audit)
{
    public static readonly (string Key, string Label, string Covers)[] Modules =
    [
        ("crm", "Leads and pipeline", "Business Hub, lead upload, contact upload"),
        ("sales", "Quotations", "Quotations and follow-ups"),
        ("billing", "Billing and payments", "Invoices, payments, billing settings, monthly bills and reminders"),
        ("maintenance", "Maintenance", "Work orders, preventive plans, inspections, service requests, My work, maintenance reports"),
        ("assets", "Assets and vendors", "Asset register, QR labels, vendors and contracts"),
        ("inventory", "Inventory and purchasing", "Stores, stock, purchase requests and orders"),
        ("parking", "Parking", "Parking slots and allocation"),
        ("visitors", "Visitors", "Visitor registration, check-in and badges"),
        ("bookings", "Room booking", "Meeting rooms, desks and amenities"),
        ("ai", "AI features", "AI search, lead reading and insights")
    ];

    public static readonly (string DocType, string Label, string Prefix, int Pad, bool Yearly)[] Documents =
    [
        ("maintenance_tasks.task_no", "Work orders", "WO", 5, false),
        ("assets.asset_code", "Asset codes", "AST", 4, false),
        ("inventory_items.sku", "Item codes", "ITM", 5, false),
        ("purchase_requests.pr_no", "Purchase requests", "PR", 5, false),
        ("purchase_orders.po_no", "Purchase orders", "PO", 5, false),
        ("goods_receipts.receipt_no", "Goods receipts", "GRN", 5, false),
        ("customers.customer_no", "Tenant codes", "TEN", 4, false),
        ("quotations.quote_no", "Quotations", "QR", 4, true),
        ("leases.lease_no", "Leases", "LSE", 4, true),
        ("payments.payment_no", "Payments", "PAY", 5, false),
        ("receipts.receipt_no", "Receipts", "RCPT", 5, true),
        ("visitors.visitor_no", "Visitor passes", "VIS", 5, false),
        ("bookings.booking_no", "Room bookings", "BK", 5, false),
        ("ledger_entries.journal_no", "Journal entries", "JE", 6, false)
    ];

    // ---------------------------------------------------------------- modules

    private sealed class ModuleRow
    {
        public string ModuleKey { get; set; } = string.Empty;
        public bool Enabled { get; set; }
    }

    public async Task<IReadOnlyList<OrgModuleDto>> ModulesAsync(Guid orgId, CancellationToken ct = default)
    {
        var stored = (await factory.QueryAsync<ModuleRow>(
            "SELECT module_key AS ModuleKey, enabled AS Enabled FROM org_modules WHERE org_id = @OrgId", new { OrgId = orgId }, ct))
            .ToDictionary(r => r.ModuleKey, r => r.Enabled);
        return Modules.Select(m => new OrgModuleDto
        {
            Key = m.Key, Label = m.Label, Covers = m.Covers, Enabled = stored.GetValueOrDefault(m.Key, true)
        }).ToList();
    }

    public async Task<ServiceResult<IReadOnlyList<OrgModuleDto>>> SaveModulesAsync(Guid orgId, Guid userId, OrgModulesRequest request,
        CancellationToken ct = default)
    {
        var before = (await ModulesAsync(orgId, ct)).ToDictionary(m => m.Key, m => m.Enabled);
        foreach (var item in request.Items)
        {
            var key = item.Key?.Trim().ToLowerInvariant();
            if (key is null || !Modules.Any(m => m.Key == key))
                return ServiceResult<IReadOnlyList<OrgModuleDto>>.Fail("validation_failed", $"Unknown module '{item.Key}'.", 400);
        }
        var changes = new List<string>();
        foreach (var item in request.Items)
        {
            var key = item.Key!.Trim().ToLowerInvariant();
            if (before[key] == item.Enabled) continue;
            await factory.ExecuteAsync("""
                INSERT INTO org_modules (org_id, module_key, enabled, updated_by) VALUES (@OrgId, @Key, @Enabled, @UserId)
                ON CONFLICT (org_id, module_key) DO UPDATE SET enabled = EXCLUDED.enabled, updated_by = EXCLUDED.updated_by
                """, new { OrgId = orgId, Key = key, item.Enabled, UserId = userId }, ct);
            changes.Add($"{Modules.First(m => m.Key == key).Label} {(item.Enabled ? "on" : "off")}");
        }
        if (changes.Count > 0)
            await audit.WriteAsync(orgId, userId, "settings", "modules", "org_modules", null, "Modules: " + string.Join(", ", changes), ct: ct);
        return ServiceResult<IReadOnlyList<OrgModuleDto>>.Success(await ModulesAsync(orgId, ct));
    }

    // -------------------------------------------------------------- numbering

    private sealed class FormatRow
    {
        public string DocType { get; set; } = string.Empty;
        public string Prefix { get; set; } = string.Empty;
        public int Pad { get; set; }
        public bool Yearly { get; set; }
    }

    public async Task<IReadOnlyList<NumberFormatDto>> NumberingAsync(Guid orgId, CancellationToken ct = default)
    {
        var stored = (await factory.QueryAsync<FormatRow>(
            "SELECT doc_type AS DocType, prefix AS Prefix, pad AS Pad, yearly AS Yearly FROM numbering_formats WHERE org_id = @OrgId",
            new { OrgId = orgId }, ct)).ToDictionary(r => r.DocType);
        var year = DateTime.UtcNow.Year;
        var list = new List<NumberFormatDto>();
        foreach (var d in Documents)
        {
            var custom = stored.TryGetValue(d.DocType, out var f);
            var prefix = custom ? f!.Prefix : d.Prefix;
            var pad = custom ? f!.Pad : d.Pad;
            var yearly = custom ? f!.Yearly : d.Yearly;
            var scope = yearly ? $"{prefix}-{year}-" : $"{prefix}-";
            var (table, column) = Split(d.DocType);
            string? last = null;
            try
            {
                last = await factory.ScalarAsync<string>(
                    $"SELECT {column} FROM {table} WHERE org_id = @OrgId AND {column} LIKE @Pattern ORDER BY (substring({column} from '[0-9]+$'))::bigint DESC LIMIT 1",
                    new { OrgId = orgId, Pattern = scope + "%" }, ct);
            }
            catch (Npgsql.PostgresException) { /* table not in this installation */ }
            list.Add(new NumberFormatDto
            {
                DocType = d.DocType, Label = d.Label, Prefix = prefix, Pad = pad, Yearly = yearly, Custom = custom,
                Example = scope + "1".PadLeft(pad, '0'), LastIssued = last
            });
        }
        return list;
    }

    private static (string Table, string Column) Split(string docType)
    {
        var parts = docType.Split('.');
        return (parts[0], parts[1]);
    }

    public async Task<ServiceResult<IReadOnlyList<NumberFormatDto>>> SaveNumberingAsync(Guid orgId, Guid userId, NumberFormatRequest r,
        CancellationToken ct = default)
    {
        var doc = Documents.FirstOrDefault(d => d.DocType == r.DocType);
        if (doc.DocType is null) return ServiceResult<IReadOnlyList<NumberFormatDto>>.Fail("validation_failed", "Unknown document type.", 400);
        if (r.Reset)
        {
            await factory.ExecuteAsync("DELETE FROM numbering_formats WHERE org_id = @OrgId AND doc_type = @DocType", new { OrgId = orgId, doc.DocType }, ct);
            await audit.WriteAsync(orgId, userId, "settings", "numbering", "numbering_formats", null, $"{doc.Label}: back to {doc.Prefix}", ct: ct);
            return ServiceResult<IReadOnlyList<NumberFormatDto>>.Success(await NumberingAsync(orgId, ct));
        }
        var errors = new Dictionary<string, string>();
        var prefix = (r.Prefix ?? string.Empty).Trim().ToUpperInvariant();
        if (!PrefixPattern().IsMatch(prefix)) errors["Prefix"] = "1 to 8 letters or digits, starting with a letter (for example WO).";
        var pad = r.Pad ?? doc.Pad;
        if (pad is < 3 or > 8) errors["Pad"] = "Between 3 and 8 digits.";
        if (errors.Count > 0) return ServiceResult<IReadOnlyList<NumberFormatDto>>.Fail("validation_failed", "Check the highlighted fields.", 400, errors);

        // Another document type may not share the prefix: numbers must say what they are.
        var clash = Documents.Where(d => d.DocType != doc.DocType).Select(d => d.DocType).ToList();
        var used = (await NumberingAsync(orgId, ct)).Where(n => clash.Contains(n.DocType) && n.Prefix == prefix).Select(n => n.Label).FirstOrDefault();
        if (used is not null)
            return ServiceResult<IReadOnlyList<NumberFormatDto>>.Fail("validation_failed", $"{used} already use {prefix}. Choose another prefix.", 400,
                new Dictionary<string, string> { ["Prefix"] = $"Already used by {used}." });

        await factory.ExecuteAsync("""
            INSERT INTO numbering_formats (org_id, doc_type, prefix, pad, yearly, updated_by) VALUES (@OrgId, @DocType, @Prefix, @Pad, @Yearly, @UserId)
            ON CONFLICT (org_id, doc_type) DO UPDATE SET prefix = EXCLUDED.prefix, pad = EXCLUDED.pad, yearly = EXCLUDED.yearly, updated_by = EXCLUDED.updated_by
            """, new { OrgId = orgId, doc.DocType, Prefix = prefix, Pad = pad, Yearly = r.Yearly ?? doc.Yearly, UserId = userId }, ct);
        await audit.WriteAsync(orgId, userId, "settings", "numbering", "numbering_formats", null,
            $"{doc.Label}: {prefix}, {pad} digits{(r.Yearly ?? doc.Yearly ? ", restarting each year" : "")}", ct: ct);
        return ServiceResult<IReadOnlyList<NumberFormatDto>>.Success(await NumberingAsync(orgId, ct));
    }

    [GeneratedRegex("^[A-Z][A-Z0-9]{0,7}$")]
    private static partial Regex PrefixPattern();

    // --------------------------------------------------------------- branding

    private sealed class BrandingRow
    {
        public string OrgName { get; set; } = string.Empty;
        public string? DisplayName { get; set; }
        public string? LegalName { get; set; }
        public string? Gstin { get; set; }
        public string? Address { get; set; }
        public string? SupportEmail { get; set; }
        public string? SupportPhone { get; set; }
        public string? Website { get; set; }
        public Guid? LogoFileId { get; set; }
        public string? AccentColor { get; set; }
        public string? EmailFooter { get; set; }
    }

    public async Task<BrandingDto> BrandingAsync(Guid orgId, CancellationToken ct = default)
    {
        var row = await factory.QuerySingleAsync<BrandingRow>("""
            SELECT o.name AS OrgName, b.display_name AS DisplayName, b.legal_name AS LegalName, b.gstin AS Gstin, b.address AS Address,
                   b.support_email AS SupportEmail, b.support_phone AS SupportPhone, b.website AS Website, b.logo_file_id AS LogoFileId,
                   b.accent_color AS AccentColor, b.email_footer AS EmailFooter
            FROM organizations o LEFT JOIN org_branding b ON b.org_id = o.id
            WHERE o.id = @OrgId
            """, new { OrgId = orgId }, ct) ?? new BrandingRow();
        return new BrandingDto
        {
            DisplayName = string.IsNullOrWhiteSpace(row.DisplayName) ? row.OrgName : row.DisplayName,
            LegalName = row.LegalName, Gstin = row.Gstin, Address = row.Address, SupportEmail = row.SupportEmail,
            SupportPhone = row.SupportPhone, Website = row.Website, LogoFileId = row.LogoFileId,
            LogoUrl = row.LogoFileId.HasValue ? files.SignedUrl(orgId, row.LogoFileId.Value) : null,
            AccentColor = row.AccentColor ?? "#0e3aab", EmailFooter = row.EmailFooter
        };
    }

    public async Task<EmailBrand> EmailBrandAsync(Guid orgId, CancellationToken ct = default)
    {
        var b = await BrandingAsync(orgId, ct);
        return new EmailBrand(b.DisplayName, b.AccentColor, b.EmailFooter);
    }

    public async Task<ServiceResult<BrandingDto>> SaveBrandingAsync(Guid orgId, Guid userId, BrandingRequest r, CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        string? Clean(string? v, int max, string field)
        {
            var t = v?.Trim();
            if (string.IsNullOrEmpty(t)) return null;
            if (t.Length > max) errors[field] = $"At most {max} characters.";
            return t;
        }
        var name = Clean(r.DisplayName, 120, "DisplayName");
        var gstin = Clean(r.Gstin, 15, "Gstin")?.ToUpperInvariant();
        if (gstin is not null && !GstinPattern().IsMatch(gstin)) errors["Gstin"] = "Enter a valid 15-character GSTIN.";
        var email = Clean(r.SupportEmail, 190, "SupportEmail");
        if (email is not null && !EmailPattern().IsMatch(email)) errors["SupportEmail"] = "Enter a valid email address.";
        var website = Clean(r.Website, 190, "Website");
        if (website is not null && !Uri.TryCreate(website.StartsWith("http", StringComparison.OrdinalIgnoreCase) ? website : "https://" + website, UriKind.Absolute, out _))
            errors["Website"] = "Enter a web address such as www.example.com.";
        var accent = (r.AccentColor ?? "#0e3aab").Trim().ToLowerInvariant();
        if (!ColorPattern().IsMatch(accent)) errors["AccentColor"] = "Use a colour like #0e3aab.";
        else if (Contrast(accent, "#ffffff") < 4.5)
            errors["AccentColor"] = $"This colour is too light for white text on buttons and headings (contrast {Contrast(accent, "#ffffff"):0.0}:1, needs 4.5:1). Choose a darker shade.";
        if (r.LogoFileId.HasValue)
        {
            var org = await files.OrgOfAsync(r.LogoFileId.Value, ct);
            if (org != orgId) errors["LogoFileId"] = "Upload the logo again.";
        }
        if (errors.Count > 0) return ServiceResult<BrandingDto>.Fail("validation_failed", "Check the highlighted fields.", 400, errors);

        var current = await BrandingAsync(orgId, ct);
        var logo = r.RemoveLogo ? null : r.LogoFileId ?? current.LogoFileId;
        await factory.ExecuteAsync("""
            INSERT INTO org_branding (org_id, display_name, legal_name, gstin, address, support_email, support_phone, website, logo_file_id, accent_color, email_footer, updated_by)
            VALUES (@OrgId, @Name, @Legal, @Gstin, @Address, @Email, @Phone, @Website, @Logo, @Accent, @Footer, @UserId)
            ON CONFLICT (org_id) DO UPDATE SET display_name = EXCLUDED.display_name, legal_name = EXCLUDED.legal_name, gstin = EXCLUDED.gstin, address = EXCLUDED.address,
                support_email = EXCLUDED.support_email, support_phone = EXCLUDED.support_phone, website = EXCLUDED.website,
                logo_file_id = EXCLUDED.logo_file_id, accent_color = EXCLUDED.accent_color, email_footer = EXCLUDED.email_footer, updated_by = EXCLUDED.updated_by
            """, new
        {
            OrgId = orgId, Name = name, Legal = Clean(r.LegalName, 160, "LegalName"), Gstin = gstin, Address = Clean(r.Address, 400, "Address"),
            Email = email, Phone = Clean(r.SupportPhone, 30, "SupportPhone"), Website = website, Logo = logo, Accent = accent,
            Footer = Clean(r.EmailFooter, 500, "EmailFooter"), UserId = userId
        }, ct);
        await audit.WriteAsync(orgId, userId, "settings", "branding", "org_branding", null, "Branding updated", ct: ct);
        return ServiceResult<BrandingDto>.Success(await BrandingAsync(orgId, ct));
    }

    /// <summary>WCAG contrast ratio between two #rrggbb colours.</summary>
    public static double Contrast(string a, string b)
    {
        static double Lum(string hex)
        {
            double C(int i)
            {
                var v = int.Parse(hex.Substring(i, 2), NumberStyles.HexNumber) / 255.0;
                return v <= 0.03928 ? v / 12.92 : Math.Pow((v + 0.055) / 1.055, 2.4);
            }
            return 0.2126 * C(1) + 0.7152 * C(3) + 0.0722 * C(5);
        }
        var (l1, l2) = (Lum(a), Lum(b));
        return (Math.Max(l1, l2) + 0.05) / (Math.Min(l1, l2) + 0.05);
    }

    /// <summary>Wraps an email body in the organisation's colours, name and footer.</summary>
    public static string Frame(EmailBrand brand, string innerHtml)
    {
        static string E(string? s) => WebUtility.HtmlEncode(s ?? string.Empty);
        return $"""
            <div style="font-family:Inter,Arial,sans-serif;color:#111827;max-width:640px;border-top:4px solid {E(brand.Accent)};padding-top:12px">
              <div style="font-weight:700;color:{E(brand.Accent)};margin-bottom:12px">{E(brand.Name)}</div>
              {innerHtml}
              {(string.IsNullOrWhiteSpace(brand.Footer) ? "" : $"<p style=\"color:#6b7280;font-size:12px;border-top:1px solid #e5e7eb;padding-top:8px;margin-top:20px\">{E(brand.Footer)}</p>")}
            </div>
            """;
    }

    [GeneratedRegex("^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$")]
    private static partial Regex GstinPattern();
    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    private static partial Regex EmailPattern();
    [GeneratedRegex("^#[0-9a-f]{6}$")]
    private static partial Regex ColorPattern();
}
