using Facilio.Model.Dtos;
using Facilio.Utils.Mail;
using Facilio.BAL.Services;
using Facilio.DAL;

namespace Facilio.BAL.Jobs;

/// <summary>
/// Notification digest: users who chose daily or weekly in Settings › Channels
/// get one in-app summary of their unread alerts instead of nothing. Realtime
/// users are skipped (they already see each alert as it happens).
/// Runs daily at 08:00; the weekly setting is only sent on Mondays.
/// </summary>
public sealed class NotificationDigestJob(DbConnectionFactory factory, NotificationService notifications,
    IEmailSender mail, MailOptions mailOptions, OrgAdminService admin, AuthOptions auth)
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
        var emailed = 0;

        foreach (var user in subscribers)
        {
            var weekly = string.Equals(user.Digest, "weekly", StringComparison.OrdinalIgnoreCase);
            if (weekly && !weeklyDue) continue;

            var days = weekly ? 7 : 1;
            var rows = await factory.QueryAsync<CountRow>("""
                SELECT category AS Category, COUNT(1) AS Count
                FROM notifications
                WHERE org_id = @OrgId AND user_id = @UserId AND read_at IS NULL
                  AND created_at >= ((NOW() AT TIME ZONE 'UTC') - (@Days) * INTERVAL '1 day')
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
            // The digest's own inbox row is not emailed again; the summary email below replaces it.
            await factory.ExecuteAsync("""
                UPDATE notifications SET email_state = 'skipped'
                WHERE org_id = @OrgId AND user_id = @UserId AND title = @Title AND email_state = 'pending'
                """, new { user.OrgId, user.UserId, Title = title }, ct);
            if (mailOptions.Enabled && await WantsEmailAsync(user, ct) is { } address)
            {
                var latest = await factory.QueryAsync<string>("""
                    SELECT title FROM notifications
                    WHERE org_id = @OrgId AND user_id = @UserId AND read_at IS NULL
                      AND created_at >= ((NOW() AT TIME ZONE 'UTC') - (@Days) * INTERVAL '1 day') AND title NOT LIKE 'Your % digest'
                    ORDER BY created_at DESC LIMIT 10
                    """, new { user.OrgId, user.UserId, Days = days }, ct);
                try
                {
                    var brand = await admin.EmailBrandAsync(user.OrgId, ct);
                    await mail.SendAsync(address, title, OrgAdminService.Frame(brand, NotificationEmailJob.DigestHtml(title, total,
                        rows.OrderByDescending(r => r.Count).Select(r => (Labels.GetValueOrDefault(r.Category, r.Category), r.Count)),
                        latest, auth.ConsoleOrigin)), ct);
                    emailed++;
                }
                catch (Exception ex) when (ex is not OperationCanceledException) { /* the in-app digest still arrived */ }
            }
            sent++;
        }

        return new JobResult(sent, sent == 0 ? "No digest needed sending."
            : $"Sent {sent} digest notification(s)" + (emailed > 0 ? $", {emailed} by email." : "."));
    }

    /// <summary>The user's address when they have email on for at least one category (no preference row counts as on).</summary>
    private async Task<string?> WantsEmailAsync(Subscriber user, CancellationToken ct)
    {
        var address = await factory.ScalarAsync<string?>("SELECT email FROM users WHERE id = @UserId", new { user.UserId }, ct);
        if (string.IsNullOrWhiteSpace(address)) return null;
        var offEverywhere = await factory.ScalarAsync<long>("""
            SELECT COUNT(1) = @Count FROM notification_preferences WHERE org_id = @OrgId AND user_id = @UserId AND email = 0
            """, new { user.OrgId, user.UserId, Count = NotificationService.Categories.Length }, ct);
        return offEverywhere == 1 ? null : address;
    }
}

/// <summary>
/// Alert emails (V057, owner question 17), every minute. A new alert is emailed to
/// people who get alerts in real time and have email on for its category. People on
/// a daily or weekly digest are not emailed each alert ("held"): their digest email
/// summarises them. Alerts over a day old, for inactive users, with email switched
/// off, or while mail is not set up, are skipped. In-app alerts are unaffected.
/// </summary>
public sealed class NotificationEmailJob(DbConnectionFactory factory, IEmailSender mail, MailOptions mailOptions,
    OrgAdminService admin, AuthOptions auth) : IBackgroundJob
{
    public string Key => "notifications.email";

    private sealed class Pending
    {
        public Guid Id { get; set; }
        public Guid OrgId { get; set; }
        public string Category { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string? Body { get; set; }
        public string Email { get; set; } = string.Empty;
    }

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        if (!mailOptions.Enabled)
        {
            var off = await factory.ExecuteAsync("UPDATE notifications SET email_state = 'skipped' WHERE email_state = 'pending'", null, ct);
            return new JobResult(0, off == 0 ? "Outgoing mail is not set up." : $"Outgoing mail is not set up; {off} alert(s) not emailed.");
        }

        var held = await factory.ExecuteAsync("""
            UPDATE notifications n
            JOIN notification_settings s ON s.org_id = n.org_id AND s.user_id = n.user_id
            SET n.email_state = 'held'
            WHERE n.email_state = 'pending' AND s.digest IN ('daily', 'weekly')
            """, null, ct);
        await factory.ExecuteAsync("""
            UPDATE notifications n
            LEFT JOIN notification_preferences p ON p.org_id = n.org_id AND p.user_id = n.user_id AND p.category = n.category
            JOIN users u ON u.id = n.user_id
            SET n.email_state = 'skipped'
            WHERE n.email_state = 'pending'
              AND (p.email = 0 OR u.status <> 'active' OR u.deleted_at IS NOT NULL OR u.email IS NULL
                   OR n.created_at < (NOW() AT TIME ZONE 'UTC') - INTERVAL '1 day')
            """, null, ct);

        var due = await factory.QueryAsync<Pending>("""
            SELECT n.id AS Id, n.org_id AS OrgId, n.category AS Category, n.title AS Title, n.body AS Body, u.email AS Email
            FROM notifications n JOIN users u ON u.id = n.user_id
            WHERE n.email_state = 'pending'
            ORDER BY n.created_at
            LIMIT 200
            """, null, ct);

        int sent = 0, failed = 0;
        var brands = new Dictionary<Guid, EmailBrand>();
        foreach (var n in due)
        {
            // Claim it first, so two servers never send the same alert.
            var claimed = await factory.ExecuteAsync("""
                UPDATE notifications SET email_state = 'sent', emailed_at = (NOW() AT TIME ZONE 'UTC') WHERE id = @Id AND email_state = 'pending'
                """, new { n.Id }, ct);
            if (claimed == 0) continue;
            try
            {
                if (!brands.TryGetValue(n.OrgId, out var brand)) brands[n.OrgId] = brand = await admin.EmailBrandAsync(n.OrgId, ct);
                await mail.SendAsync(n.Email, n.Title, OrgAdminService.Frame(brand, AlertHtml(n.Title, n.Body, n.Category, auth.ConsoleOrigin)), ct);
                sent++;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                await factory.ExecuteAsync("UPDATE notifications SET email_state = 'failed' WHERE id = @Id", new { n.Id }, CancellationToken.None);
                failed++;
            }
        }

        var message = $"{sent} alert email(s) sent.";
        if (held > 0) message += $" {held} held for digests.";
        if (failed > 0) message += $" {failed} could not be sent.";
        return new JobResult(sent, message);
    }

    public static string AlertHtml(string title, string? body, string category, string consoleOrigin)
    {
        static string H(string? s) => System.Net.WebUtility.HtmlEncode(s ?? string.Empty);
        var link = consoleOrigin.TrimEnd('/') + "/app/notifications";
        return $"<h2 style=\"font-size:17px;margin:0 0 8px\">{H(title)}</h2>"
             + (string.IsNullOrWhiteSpace(body) ? "" : $"<p>{H(body)}</p>")
             + $"<p><a href=\"{H(link)}\" style=\"display:inline-block;padding:9px 16px;background:#0e3aab;color:#fff;border-radius:8px;text-decoration:none\">Open in Facilio</a></p>"
             + $"<p style=\"color:#6b7280;font-size:12px\">You get this because email alerts are on for {H(category)}. Change it in Settings › Channels.</p>";
    }

    public static string DigestHtml(string title, int total, IEnumerable<(string Label, int Count)> counts,
        IEnumerable<string> latest, string consoleOrigin)
    {
        static string H(string? s) => System.Net.WebUtility.HtmlEncode(s ?? string.Empty);
        var link = consoleOrigin.TrimEnd('/') + "/app/notifications";
        var sb = new System.Text.StringBuilder();
        sb.Append($"<h2 style=\"font-size:17px;margin:0 0 8px\">{H(title)}</h2><p>You have {total} unread alert{(total == 1 ? "" : "s")}:</p><ul>");
        foreach (var (label, count) in counts) sb.Append($"<li>{count} {H(label)}</li>");
        sb.Append("</ul>");
        var recent = latest.ToList();
        if (recent.Count > 0)
        {
            sb.Append("<p style=\"margin-bottom:4px\"><strong>Most recent</strong></p><ul>");
            foreach (var t in recent) sb.Append($"<li>{H(t)}</li>");
            sb.Append("</ul>");
        }
        sb.Append($"<p><a href=\"{H(link)}\" style=\"display:inline-block;padding:9px 16px;background:#0e3aab;color:#fff;border-radius:8px;text-decoration:none\">Open your alerts</a></p>");
        sb.Append("<p style=\"color:#6b7280;font-size:12px\">You get this summary instead of one email per alert. Change it in Settings › Channels.</p>");
        return sb.ToString();
    }
}
