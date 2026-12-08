using Facilio.BAL.Services;
using Facilio.DAL;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Utils.Mail;

namespace Facilio.BAL.Jobs;

/// <summary>
/// Emails the maintenance report to subscribers (V050): weekly reports go out on
/// Mondays and cover the previous Monday–Sunday; monthly reports go out on the 1st
/// and cover the previous month. Dates are each organisation's own calendar.
/// last_sent_on stops a second email when the job is run again the same day.
/// </summary>
public sealed class MaintenanceReportJob(MySqlConnectionFactory factory, MaintenanceReportService reports,
    AuthRepository auth, IEmailSender mail, OrgAdminService admin) : IBackgroundJob
{
    public string Key => "maintenance.report";

    private sealed class Subscriber
    {
        public Guid Id { get; set; }
        public Guid OrgId { get; set; }
        public Guid UserId { get; set; }
        public string Email { get; set; } = string.Empty;
        public string Frequency { get; set; } = "weekly";
        public Guid? BuildingId { get; set; }
        public string? BuildingName { get; set; }
        public DateTime? LastSentOn { get; set; }
        public string? Timezone { get; set; }
    }

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        var subscribers = await factory.QueryAsync<Subscriber>("""
            SELECT s.id AS Id, s.org_id AS OrgId, s.user_id AS UserId, u.email AS Email, s.frequency AS Frequency,
                   s.building_id AS BuildingId, b.name AS BuildingName, s.last_sent_on AS LastSentOn, o.timezone AS Timezone
            FROM maintenance_report_subscriptions s
            JOIN users u ON u.id = s.user_id AND u.status = 'active' AND u.deleted_at IS NULL
            JOIN organizations o ON o.id = s.org_id
            LEFT JOIN buildings b ON b.id = s.building_id
            """, null, ct);
        if (subscribers.Count == 0) return new JobResult(0, "Nobody has subscribed to the maintenance report.");

        var sent = 0;
        foreach (var s in subscribers)
        {
            var today = Zones.Today(s.Timezone, DateTime.UtcNow);
            if (s.LastSentOn?.Date == today) continue;

            DateTime from, to;
            if (s.Frequency == "monthly")
            {
                if (today.Day != 1) continue;
                from = today.AddMonths(-1);
                to = today.AddDays(-1);
            }
            else
            {
                if (today.DayOfWeek != DayOfWeek.Monday) continue;
                from = today.AddDays(-7);
                to = today.AddDays(-1);
            }

            // The same scope the person has on screen.
            var scope = await auth.HasPermissionAsync(s.OrgId, s.UserId, Permissions.ReportsView, ct)
                ? new WorkOrderScope(s.UserId, "all")
                : new WorkOrderScope(s.UserId, await auth.GetScopeAsync(s.OrgId, s.UserId, Permissions.MaintenanceView, ct) ?? "none");
            if (scope.Rule == "none") continue; // lost access since subscribing

            var report = await reports.GetAsync(s.OrgId, new MaintenanceReportQuery { From = from, To = to, BuildingId = s.BuildingId }, scope, ct);
            if (!report.Ok) continue;

            var subject = $"Maintenance report {from:dd MMM} to {to:dd MMM yyyy}";
            var brand = await admin.EmailBrandAsync(s.OrgId, ct);
            await mail.SendAsync(s.Email, subject, OrgAdminService.Frame(brand, MaintenanceReportService.EmailHtml(report.Value!, s.BuildingName)), ct);
            await factory.ExecuteAsync("UPDATE maintenance_report_subscriptions SET last_sent_on = @Today WHERE id = @Id",
                new { Today = today, s.Id }, ct);
            sent++;
        }
        return new JobResult(sent, sent == 0 ? "No reports were due today." : $"Sent {sent} maintenance report(s).");
    }
}
