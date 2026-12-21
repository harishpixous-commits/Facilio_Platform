using Facilio.BAL.Services;
using Facilio.DAL;

namespace Facilio.BAL.Jobs;

/// <summary>
/// AST-06, daily 03:00: 90 and 30 days before an asset warranty, an AMC
/// contract or a document (certificate, insurance...) ends, the people who
/// manage assets are told. Each alert goes once per end date (expiry_alerts),
/// and something already inside 30 days gets only the 30-day alert.
/// </summary>
public sealed class AssetExpiryJob(DbConnectionFactory factory, NotificationService notifications) : IBackgroundJob
{
    public string Key => "assets.expiry";
    private static readonly int[] Windows = [30, 90];

    private sealed class Ending
    {
        public string EntityType { get; set; } = string.Empty;
        public Guid EntityId { get; set; }
        public string Label { get; set; } = string.Empty;
        public DateTime TargetDate { get; set; }
        public Guid? Owner { get; set; }
    }

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        var sent = 0;
        foreach (var org in await OrgList.AllAsync(factory, ct))
        {
            var today = Zones.Today(org.Timezone, DateTime.UtcNow);
            var ending = await factory.QueryAsync<Ending>("""
                SELECT 'asset_warranty' AS entity_type, a.id AS entity_id, CONCAT(a.asset_code, ' ', a.name, ' warranty') AS label,
                       a.warranty_until AS target_date, a.assigned_to AS owner
                FROM assets a
                WHERE a.org_id = @OrgId AND a.deleted_at IS NULL AND a.status <> 'retired'
                  AND a.warranty_until BETWEEN @Today AND (@Today + (90) * INTERVAL '1 day')
                UNION ALL
                SELECT 'amc', c.id, CONCAT(COALESCE(c.title, CONCAT('Contract ', COALESCE(c.contract_no, ''))), COALESCE(CONCAT(' with ', v.name), '')), c.end_date, NULL
                FROM amc_contracts c LEFT JOIN vendors v ON v.id = c.vendor_id
                WHERE c.org_id = @OrgId AND c.deleted_at IS NULL
                  AND c.end_date BETWEEN @Today AND (@Today + (90) * INTERVAL '1 day')
                  -- already renewed: a later contract with the same vendor and title continues it
                  AND NOT EXISTS (SELECT 1 FROM amc_contracts n WHERE n.org_id = c.org_id AND n.vendor_id = c.vendor_id AND n.id <> c.id
                                  AND n.deleted_at IS NULL AND COALESCE(n.title, '') = COALESCE(c.title, '') AND n.start_date > c.start_date)
                UNION ALL
                SELECT 'document', d.id, CONCAT(d.title, ' for ', a.asset_code, ' ', a.name), d.expires_on, a.assigned_to
                FROM asset_documents d JOIN assets a ON a.id = d.asset_id
                WHERE d.org_id = @OrgId AND a.deleted_at IS NULL AND d.expires_on IS NOT NULL
                  AND d.expires_on BETWEEN @Today AND (@Today + (90) * INTERVAL '1 day')
                """, new { OrgId = org.Id, Today = today }, ct);
            if (ending.Count == 0) continue;

            IReadOnlyList<Guid>? managers = null;
            foreach (var item in ending)
            {
                var daysLeft = (item.TargetDate.Date - today).Days;
                var windows = Windows.Where(w => daysLeft <= w).ToList();
                if (windows.Count == 0) continue;

                // Record every window already reached; alert only if the tightest one is new.
                var newest = 0;
                foreach (var window in windows)
                {
                    var added = await factory.ExecuteAsync("""
                        INSERT INTO expiry_alerts (id, org_id, entity_type, entity_id, days_before, target_date)
                        VALUES (gen_random_uuid()::text, @OrgId, @Type, @Id, @Days, @Target)
                        ON CONFLICT DO NOTHING
                        """, new { OrgId = org.Id, Type = item.EntityType, Id = item.EntityId, Days = window, Target = item.TargetDate.Date }, ct);
                    if (added > 0 && window == windows.Min()) newest = window;
                }
                if (newest == 0) continue;

                managers ??= await factory.QueryAsync<Guid>("""
                    SELECT DISTINCT u.id FROM users u
                    JOIN user_building_roles ubr ON ubr.user_id = u.id
                    JOIN role_permissions rp ON rp.role_id = ubr.role_id
                    JOIN permissions p ON p.id = rp.permission_id
                    WHERE u.org_id = @OrgId AND u.status = 'active' AND u.deleted_at IS NULL AND p.perm_key = 'assets.edit'
                    """, new { OrgId = org.Id }, ct);
                var people = new HashSet<Guid>(managers);
                if (item.Owner is { } owner) people.Add(owner);
                var entityTable = item.EntityType switch { "amc" => "amc_contracts", "document" => "asset_documents", _ => "assets" };
                foreach (var person in people)
                    await notifications.NotifyAsync(org.Id, person, "operations",
                        daysLeft <= 0 ? $"{item.Label} ends today" : $"{item.Label} ends in {daysLeft} day{(daysLeft == 1 ? "" : "s")}",
                        $"{item.Label} ends on {item.TargetDate:dd MMM yyyy}. Renew it or plan the replacement.", entityTable, item.EntityId, ct);
                sent++;
            }
        }
        return new JobResult(sent, sent == 0 ? "Nothing ends within 90 days that was not already announced." : $"{sent} expiry alert(s) sent.");
    }
}
