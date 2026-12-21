using Facilio.BAL.Services;
using Facilio.DAL;

namespace Facilio.BAL.Jobs;

internal sealed class OrgRow
{
    public Guid Id { get; set; }
    public string? Timezone { get; set; }
}

internal static class OrgList
{
    public static async Task<IReadOnlyList<OrgRow>> AllAsync(DbConnectionFactory factory, CancellationToken ct) =>
        await factory.QueryAsync<OrgRow>("SELECT id, timezone FROM organizations ORDER BY id", null, ct);
}

/// <summary>
/// MNT-02, nightly 01:00: open, scheduled and assigned work orders whose due
/// date has passed (in the organisation's own time zone) become "overdue". The
/// assignee, or the creator if nobody is assigned, is told. Work already in
/// progress keeps its status and shows as late on screen.
/// </summary>
public sealed class OverdueWorkOrdersJob(DbConnectionFactory factory, NotificationService notifications) : IBackgroundJob
{
    public string Key => "maintenance.overdue";

    private sealed class Row
    {
        public Guid Id { get; set; }
        public string TaskNo { get; set; } = string.Empty;
        public string? Title { get; set; }
        public Guid? AssignedTo { get; set; }
        public Guid? CreatedBy { get; set; }
        public DateTime DueDate { get; set; }
    }

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        var total = 0;
        foreach (var org in await OrgList.AllAsync(factory, ct))
        {
            var today = Zones.Today(org.Timezone, DateTime.UtcNow);
            var rows = await factory.QueryAsync<Row>("""
                SELECT id, task_no, title, assigned_to, created_by, due_date FROM maintenance_tasks
                WHERE org_id = @OrgId AND deleted_at IS NULL AND status IN ('open','scheduled','assigned')
                  AND due_date < @Today
                """, new { OrgId = org.Id, Today = today }, ct);

            foreach (var row in rows)
            {
                // The status guard makes a concurrent change (someone just started it) win.
                var changed = await factory.ExecuteAsync("""
                    UPDATE maintenance_tasks SET status = 'overdue', updated_at = (NOW() AT TIME ZONE 'UTC')
                    WHERE id = @Id AND status IN ('open','scheduled','assigned')
                    """, new { row.Id }, ct);
                if (changed == 0) continue;
                total++;

                await factory.ExecuteAsync("""
                    INSERT INTO maintenance_updates (id, org_id, task_id, note, status_after, by_user, created_at)
                    VALUES (gen_random_uuid()::text, @OrgId, @Id, @Note, 'overdue', NULL, (NOW() AT TIME ZONE 'UTC'))
                    """, new { OrgId = org.Id, row.Id, Note = $"Marked overdue: it was due on {row.DueDate:dd MMM yyyy}." }, ct);

                if ((row.AssignedTo ?? row.CreatedBy) is { } who)
                    await notifications.NotifyAsync(org.Id, who, "maintenance", "Work order overdue",
                        $"{row.TaskNo}: {row.Title} was due on {row.DueDate:dd MMM yyyy}.", "maintenance_tasks", row.Id, ct);
            }
        }
        return new JobResult(total, total == 0 ? "No work orders became overdue." : $"{total} work order(s) marked overdue.");
    }
}

/// <summary>MNT-07, nightly 02:00: raises work orders from preventive plans.</summary>
public sealed class PreventiveGeneratorJob(DbConnectionFactory factory, PreventivePlanService plans) : IBackgroundJob
{
    public string Key => "maintenance.pm";

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        int created = 0, skipped = 0;
        var errors = new List<string>();
        foreach (var org in await OrgList.AllAsync(factory, ct))
        {
            var today = Zones.Today(org.Timezone, DateTime.UtcNow);
            var result = await plans.GenerateDueAsync(org.Id, today, ct);
            created += result.Created;
            skipped += result.Skipped;
            errors.AddRange(result.Errors);
        }

        var message = $"{created} work order(s) created from preventive plans.";
        if (skipped > 0) message += $" {skipped} missed occurrence(s) older than one period were skipped.";
        if (errors.Count > 0) message += " Problems: " + string.Join("; ", errors.Take(10));
        return new JobResult(created, message);
    }
}

/// <summary>
/// MNT-11, every 15 minutes: when a work order passes 75% of its response or
/// resolution time the assignee is warned; when the target is missed the
/// assignee, team lead and maintenance approvers are told. Each alert goes out
/// once per target (work_order_sla_events). On-hold and approval-pending work
/// is not chased.
/// </summary>
public sealed class SlaWatchJob(DbConnectionFactory factory, NotificationService notifications) : IBackgroundJob
{
    public string Key => "maintenance.sla";

    private sealed class Due
    {
        public Guid Id { get; set; }
        public Guid OrgId { get; set; }
        public string TaskNo { get; set; } = string.Empty;
        public string? Title { get; set; }
        public Guid? AssignedTo { get; set; }
        public Guid? TeamId { get; set; }
        public Guid? CreatedBy { get; set; }
        public string Kind { get; set; } = string.Empty;
        public DateTime TargetAt { get; set; }
    }

    // One row per (work order, alert kind) that is due now. "At risk" = less than 25% of the time left.
    private const string Candidates = """
        SELECT t.id, t.org_id, t.task_no, t.title, t.assigned_to, t.team_id, t.created_by, k.kind,
               CASE WHEN k.kind LIKE 'response%' THEN t.response_due_at ELSE t.sla_due_at END AS target_at
        FROM maintenance_tasks t
        CROSS JOIN (SELECT 'response_at_risk' AS kind UNION ALL SELECT 'response_breached'
                    UNION ALL SELECT 'resolution_at_risk' UNION ALL SELECT 'resolution_breached') k
        WHERE t.deleted_at IS NULL
          AND t.status NOT IN ('completed','verified','cancelled','on_hold','awaiting_approval')
          AND (
            (k.kind = 'response_at_risk' AND t.responded_at IS NULL AND t.response_due_at > (NOW() AT TIME ZONE 'UTC')
               AND (NOW() AT TIME ZONE 'UTC') >= (t.response_due_at - (ROUND(FLOOR(EXTRACT(EPOCH FROM ((t.response_due_at) - (t.created_at))))::bigint * 0.25)) * INTERVAL '1 second'))
         OR (k.kind = 'response_breached' AND t.responded_at IS NULL AND t.response_due_at <= (NOW() AT TIME ZONE 'UTC'))
         OR (k.kind = 'resolution_at_risk' AND t.sla_due_at > (NOW() AT TIME ZONE 'UTC')
               AND (NOW() AT TIME ZONE 'UTC') >= (t.sla_due_at - (ROUND(FLOOR(EXTRACT(EPOCH FROM ((t.sla_due_at) - (t.created_at))))::bigint * 0.25)) * INTERVAL '1 second'))
         OR (k.kind = 'resolution_breached' AND t.sla_due_at <= (NOW() AT TIME ZONE 'UTC'))
          )
          AND NOT EXISTS (SELECT 1 FROM work_order_sla_events e
                          WHERE e.task_id = t.id AND e.kind = k.kind
                            AND e.target_at = CASE WHEN k.kind LIKE 'response%' THEN t.response_due_at ELSE t.sla_due_at END)
        LIMIT 500
        """;

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        var rows = await factory.QueryAsync<Due>(Candidates, null, ct);
        var sent = 0;
        foreach (var row in rows)
        {
            // Record first; ON CONFLICT DO NOTHING means a second instance cannot alert twice.
            var recorded = await factory.ExecuteAsync("""
                INSERT INTO work_order_sla_events (id, org_id, task_id, kind, target_at)
                VALUES (gen_random_uuid()::text, @OrgId, @Id, @Kind, @TargetAt)
                ON CONFLICT DO NOTHING
                """, new { row.OrgId, row.Id, row.Kind, row.TargetAt }, ct);
            if (recorded == 0) continue;

            var breached = row.Kind.EndsWith("breached", StringComparison.Ordinal);
            var what = row.Kind.StartsWith("response", StringComparison.Ordinal) ? "response" : "resolution";
            var title = breached ? $"SLA {what} target missed" : $"SLA {what} target close";
            var body = breached
                ? $"{row.TaskNo}: {row.Title} missed its {what} target ({row.TargetAt:dd MMM HH:mm} UTC)."
                : $"{row.TaskNo}: {row.Title} must be {(what == "response" ? "picked up" : "resolved")} by {row.TargetAt:dd MMM HH:mm} UTC.";

            foreach (var user in await RecipientsAsync(row, breached, ct))
                await notifications.NotifyAsync(row.OrgId, user, "maintenance", title, body, "maintenance_tasks", row.Id, ct);

            await factory.ExecuteAsync("""
                INSERT INTO maintenance_updates (id, org_id, task_id, note, status_after, by_user, created_at)
                VALUES (gen_random_uuid()::text, @OrgId, @Id, @Note, NULL, NULL, (NOW() AT TIME ZONE 'UTC'))
                """, new { row.OrgId, row.Id, Note = breached ? $"SLA {what} target missed; escalated." : $"SLA {what} target is close." }, ct);
            sent++;
        }
        return new JobResult(sent, sent == 0 ? "No SLA alerts due." : $"{sent} SLA alert(s) sent.");
    }

    private async Task<IReadOnlyList<Guid>> RecipientsAsync(Due row, bool escalate, CancellationToken ct)
    {
        var people = new HashSet<Guid>();
        if (row.AssignedTo is { } assignee) people.Add(assignee);
        if (row.TeamId is { } team)
        {
            var members = await factory.QueryAsync<Guid>(
                row.AssignedTo is null
                    ? "SELECT user_id FROM maintenance_team_members WHERE team_id = @Team"
                    : "SELECT user_id FROM maintenance_team_members WHERE team_id = @Team AND is_lead = 1",
                new { Team = team }, ct);
            people.UnionWith(members);
        }
        if (people.Count == 0 && row.CreatedBy is { } creator) people.Add(creator);
        if (escalate)
        {
            // Escalation: everyone who may approve maintenance (Owner, Admin, Facility Manager by default).
            var managers = await factory.QueryAsync<Guid>("""
                SELECT DISTINCT u.id FROM users u
                JOIN user_building_roles ubr ON ubr.user_id = u.id
                JOIN role_permissions rp ON rp.role_id = ubr.role_id
                JOIN permissions p ON p.id = rp.permission_id
                WHERE u.org_id = @OrgId AND u.status = 'active' AND u.deleted_at IS NULL AND p.perm_key = 'maintenance.approve'
                """, new { row.OrgId }, ct);
            people.UnionWith(managers);
        }
        return people.ToList();
    }
}
