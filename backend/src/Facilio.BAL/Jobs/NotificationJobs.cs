using Facilio.BAL.Services;
using Facilio.DAL;

namespace Facilio.BAL.Jobs;

/// <summary>
/// Notification digest: users who chose daily or weekly in Settings › Channels
/// get one in-app summary of their unread alerts instead of nothing. Realtime
/// users are skipped (they already see each alert as it happens).
/// Runs daily at 08:00; the weekly setting is only sent on Mondays.
/// </summary>
public sealed class NotificationDigestJob(MySqlConnectionFactory factory, NotificationService notifications)
    : IBackgroundJob
{
    public string Key => "notifications.digest";

    private sealed class Subscriber
    {
        public Guid OrgId { get; set; }
        public Guid UserId { get; set; }
        public string Digest { get; set; } = "daily";
    }

    private sealed class CountRow
    {
        public string Category { get; set; } = string.Empty;
        public int Count { get; set; }
    }

    private static readonly Dictionary<string, string> Labels = new(StringComparer.OrdinalIgnoreCase)
    {
        ["payments"] = "payments",
        ["maintenance"] = "maintenance",
        ["leads"] = "leads",
        ["quotations"] = "quotations",
        ["operations"] = "operations",
        ["documents"] = "documents",
        ["companies"] = "companies"
    };

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        const string subscribersSql = """
            SELECT s.org_id AS OrgId, s.user_id AS UserId, s.digest AS Digest
            FROM notification_settings s
            JOIN users u ON u.id = s.user_id
            WHERE s.digest IN ('daily', 'weekly')
              AND u.status = 'active' AND u.deleted_at IS NULL
            """;
        var subscribers = await factory.QueryAsync<Subscriber>(subscribersSql, null, ct);
        if (subscribers.Count == 0) return new JobResult(0, "Nobody asked for a digest.");

        var weeklyDue = DateTime.UtcNow.DayOfWeek == DayOfWeek.Monday;
        var sent = 0;

        foreach (var user in subscribers)
        {
            var weekly = string.Equals(user.Digest, "weekly", StringComparison.OrdinalIgnoreCase);
            if (weekly && !weeklyDue) continue;

            var days = weekly ? 7 : 1;
            var rows = await factory.QueryAsync<CountRow>("""
                SELECT category AS Category, COUNT(1) AS Count
                FROM notifications
                WHERE org_id = @OrgId AND user_id = @UserId AND read_at IS NULL
                  AND created_at >= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL @Days DAY)
                  AND title NOT LIKE 'Your % digest'
                GROUP BY category
                """, new { user.OrgId, user.UserId, Days = days }, ct);

            var total = rows.Sum(r => r.Count);
            if (total == 0) continue;

            var summary = string.Join(", ", rows
                .OrderByDescending(r => r.Count)
                .Select(r => $"{r.Count} {Labels.GetValueOrDefault(r.Category, r.Category)}"));
            var title = weekly ? "Your weekly digest" : "Your daily digest";
            var body = $"{total} unread alert{(total == 1 ? string.Empty : "s")}: {summary}.";

            await notifications.NotifyAsync(user.OrgId, user.UserId, "operations", title, body, ct: ct);
            sent++;
        }

        return new JobResult(sent, sent == 0 ? "No digest needed sending." : $"Sent {sent} digest notification(s).");
    }
}
