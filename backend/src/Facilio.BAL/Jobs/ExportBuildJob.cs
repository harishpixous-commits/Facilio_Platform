using Facilio.BAL.Services;

namespace Facilio.BAL.Jobs;

/// <summary>
/// Export builder (doc 06, on demand; V054). Runs every minute and straight
/// after a new export is asked for: builds each queued export, tells the person
/// it is ready, and removes export files older than 7 days.
/// </summary>
public sealed class ExportBuildJob(ReportService reports) : IBackgroundJob
{
    public string Key => "reports.exports";

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        var (built, failed, expired) = await reports.BuildQueuedAsync(ct);
        var summary = built + failed == 0 ? "No exports were waiting." : $"{built} export(s) built, {failed} failed.";
        if (expired > 0) summary += $" {expired} old export file(s) removed.";
        return new JobResult(built + failed + expired, summary);
    }
}
