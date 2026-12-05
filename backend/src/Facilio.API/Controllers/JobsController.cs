using Facilio.API.Infrastructure;
using Facilio.BAL.Jobs;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

/// <summary>Settings › Background jobs: schedules, history, run now (V016).</summary>
[ApiController]
[Authorize]
[Route("api/v1/system/jobs")]
public sealed class JobsController(JobStore store, IEnumerable<JobRegistration> registrations, JobOptions options)
    : ControllerBase
{
    public sealed class JobScheduleUpdate
    {
        public bool Enabled { get; set; } = true;
        public string? DailyAt { get; set; }
        public int? IntervalMinutes { get; set; }
    }

    [RequirePermission(Permissions.SettingsJobsView)]
    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct)
    {
        var known = registrations.Select(r => r.Key).ToHashSet();
        var schedules = (await store.SchedulesAsync(ct)).Where(s => known.Contains(s.JobKey));
        return Ok(new { RunnerEnabled = options.Enabled, options.TimeZone, Jobs = schedules });
    }

    [RequirePermission(Permissions.SettingsJobsView)]
    [HttpGet("runs")]
    public async Task<IActionResult> Runs([FromQuery] string? job, [FromQuery] int limit = 50, CancellationToken ct = default) =>
        Ok(await store.RunsAsync(string.IsNullOrWhiteSpace(job) ? null : job, limit, ct));

    [RequirePermission(Permissions.SettingsJobsEdit)]
    [HttpPost("{key}/run")]
    public async Task<IActionResult> RunNow(string key, CancellationToken ct)
    {
        if (!registrations.Any(r => r.Key == key)) return NotFound();
        return await store.RequestRunAsync(key, ct)
            ? Accepted(new { ok = true, message = "The job starts within a minute." })
            : Conflict(new ApiError { Code = "disabled", Message = "Turn the job on before running it." });
    }

    [RequirePermission(Permissions.SettingsJobsEdit)]
    [HttpPut("{key}")]
    public async Task<IActionResult> Update(string key, [FromBody] JobScheduleUpdate body, CancellationToken ct)
    {
        if (!registrations.Any(r => r.Key == key)) return NotFound();
        var daily = string.IsNullOrWhiteSpace(body.DailyAt) ? null : body.DailyAt.Trim();
        if (daily is not null && !System.Text.RegularExpressions.Regex.IsMatch(daily, "^([01][0-9]|2[0-3]):[0-5][0-9]$"))
            return BadRequest(new ApiError { Code = "validation", Message = "Use a 24-hour time such as 01:30." });
        if (daily is null && body.IntervalMinutes is not (>= 1 and <= 10080))
            return BadRequest(new ApiError { Code = "validation", Message = "Give a daily time or an interval of 1 to 10080 minutes." });
        await store.UpdateScheduleAsync(key, body.Enabled, daily, daily is null ? body.IntervalMinutes : null, ct);
        return Ok(new { ok = true });
    }
}
