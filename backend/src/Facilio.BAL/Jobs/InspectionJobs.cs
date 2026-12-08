using Facilio.BAL.Services;
using Facilio.DAL;

namespace Facilio.BAL.Jobs;

/// <summary>
/// Recurring inspections (V055, owner question 14): hourly, creates the inspections
/// that repeating templates owe for each organisation's current day, assigned to the
/// template's default inspector, who is told. Never creates an occurrence twice.
/// </summary>
public sealed class RecurringInspectionsJob(MySqlConnectionFactory factory, InspectionService inspections) : IBackgroundJob
{
    public string Key => "inspections.recurring";

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        int created = 0, skipped = 0;
        var errors = new List<string>();
        foreach (var org in await OrgList.AllAsync(factory, ct))
        {
            var today = Zones.Today(org.Timezone, DateTime.UtcNow);
            var result = await inspections.GenerateRecurringAsync(org.Id, today, org.Timezone, ct);
            created += result.Created;
            skipped += result.Skipped;
            errors.AddRange(result.Errors);
        }

        var message = $"{created} inspection(s) created from repeating templates.";
        if (skipped > 0) message += $" {skipped} missed occurrence(s) older than one period were skipped.";
        if (errors.Count > 0) message += " Problems: " + string.Join("; ", errors.Take(10));
        return new JobResult(created, message);
    }
}
