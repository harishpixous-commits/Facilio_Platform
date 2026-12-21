using Facilio.DAL;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Facilio.BAL.Jobs;

/// <summary>Settings for the background job runner (appsettings "Jobs").</summary>
public sealed class JobOptions
{
    /// <summary>Turn the runner off on an instance (e.g. a read-only replica).</summary>
    public bool Enabled { get; set; } = true;
    /// <summary>Time zone for daily jobs ("01:00" means 01:00 here).</summary>
    public string TimeZone { get; set; } = "Asia/Kolkata";
    /// <summary>How often the runner looks for due jobs.</summary>
    public int PollSeconds { get; set; } = 30;
    /// <summary>How long a claimed job stays locked to this instance.</summary>
    public int LeaseMinutes { get; set; } = 15;
}

public sealed record JobResult(int Items, string Message);

/// <summary>One background job. Jobs run across every organisation.</summary>
public interface IBackgroundJob
{
    string Key { get; }
    Task<JobResult> RunAsync(CancellationToken ct);
}

public sealed class JobScheduleRow
{
    public string JobKey { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool Enabled { get; set; }
    public string? DailyAt { get; set; }
    public int? IntervalMinutes { get; set; }
    public DateTime? NextRunAt { get; set; }
    public DateTime? LastRunAt { get; set; }
    public string? LastStatus { get; set; }
    /// <summary>Someone pressed "Run now".</summary>
    public bool RunRequested { get; set; }
    public string? LockedBy { get; set; }
    public DateTime? LockedUntil { get; set; }
}

public sealed class JobRunRow
{
    public Guid Id { get; set; }
    public string JobKey { get; set; } = string.Empty;
    public string TriggerType { get; set; } = "schedule";
    public DateTime StartedAt { get; set; }
    public DateTime? FinishedAt { get; set; }
    public string Status { get; set; } = "running";
    public int Items { get; set; }
    public string? Message { get; set; }
    public string? Host { get; set; }
}

/// <summary>Schedules, leases and run history in MySQL (V016).</summary>
public sealed class JobStore(DbConnectionFactory factory, JobOptions options)
{
    public static readonly string Host = $"{Environment.MachineName}:{Environment.ProcessId}";

    public TimeZoneInfo Zone => Zones.Find(options.TimeZone);

    public async Task<IReadOnlyList<JobScheduleRow>> SchedulesAsync(CancellationToken ct = default) =>
        await factory.QueryAsync<JobScheduleRow>("SELECT * FROM job_schedules ORDER BY name", null, ct);

    public async Task<IReadOnlyList<JobRunRow>> RunsAsync(string? jobKey, int limit, CancellationToken ct = default) =>
        await factory.QueryAsync<JobRunRow>("""
            SELECT * FROM job_runs WHERE (@Key IS NULL OR job_key = @Key)
            ORDER BY started_at DESC LIMIT @Limit
            """, new { Key = jobKey, Limit = Math.Clamp(limit, 1, 200) }, ct);

    /// <summary>
    /// Claims a job whose next run is due (or that is asked to run now) by
    /// taking a lease. Only one instance wins; the others see 0 rows changed.
    /// </summary>
    public async Task<bool> TryClaimAsync(string jobKey, CancellationToken ct = default) =>
        await factory.ExecuteAsync("""
            UPDATE job_schedules
            SET locked_by = @Host, locked_until = ((NOW() AT TIME ZONE 'UTC') + (@Lease) * INTERVAL '1 minute')
            WHERE job_key = @Key AND enabled = 1
              AND (next_run_at IS NULL OR next_run_at <= (NOW() AT TIME ZONE 'UTC'))
              AND (locked_until IS NULL OR locked_until < (NOW() AT TIME ZONE 'UTC'))
            """, new { Host, Lease = options.LeaseMinutes, Key = jobKey }, ct) == 1;

    public async Task<Guid> StartRunAsync(string jobKey, string trigger, CancellationToken ct = default)
    {
        var id = Guid.NewGuid();
        await factory.ExecuteAsync("""
            INSERT INTO job_runs (id, job_key, trigger_type, started_at, status, host)
            VALUES (@Id, @Key, @Trigger, (NOW() AT TIME ZONE 'UTC'), 'running', @Host)
            """, new { Id = id, Key = jobKey, Trigger = trigger, Host }, ct);
        return id;
    }

    public async Task FinishRunAsync(Guid runId, JobScheduleRow schedule, bool ok, int items, string message,
        CancellationToken ct = default)
    {
        var status = ok ? "succeeded" : "failed";
        await factory.ExecuteAsync("""
            UPDATE job_runs SET finished_at = (NOW() AT TIME ZONE 'UTC'), status = @Status, items = @Items, message = @Message
            WHERE id = @Id
            """, new { Id = runId, Status = status, Items = items, Message = Truncate(message, 2000) }, ct);
        await factory.ExecuteAsync("""
            UPDATE job_schedules
            SET last_run_at = (NOW() AT TIME ZONE 'UTC'), last_status = @Status, next_run_at = @Next,
                run_requested = 0, locked_by = NULL, locked_until = NULL
            WHERE job_key = @Key
            """, new { Status = status, Next = NextRun(schedule, DateTime.UtcNow), Key = schedule.JobKey }, ct);
    }

    /// <summary>Makes a job due now; the runner picks it up within one poll.</summary>
    public async Task<bool> RequestRunAsync(string jobKey, CancellationToken ct = default) =>
        await factory.ExecuteAsync(
            "UPDATE job_schedules SET next_run_at = (NOW() AT TIME ZONE 'UTC'), run_requested = 1 WHERE job_key = @Key AND enabled = 1",
            new { Key = jobKey }, ct) == 1;

    public async Task<bool> UpdateScheduleAsync(string jobKey, bool enabled, string? dailyAt, int? intervalMinutes,
        CancellationToken ct = default)
    {
        var row = new JobScheduleRow { JobKey = jobKey, DailyAt = dailyAt, IntervalMinutes = intervalMinutes };
        return await factory.ExecuteAsync("""
            UPDATE job_schedules SET enabled = @Enabled, daily_at = @DailyAt, interval_minutes = @Interval, next_run_at = @Next
            WHERE job_key = @Key
            """, new
        {
            Enabled = enabled, DailyAt = dailyAt, Interval = intervalMinutes,
            Next = NextRun(row, DateTime.UtcNow), Key = jobKey
        }, ct) == 1;
    }

    /// <summary>Next UTC run: the next HH:MM in the job zone, or now + interval.</summary>
    public DateTime NextRun(JobScheduleRow schedule, DateTime utcNow)
    {
        if (!string.IsNullOrEmpty(schedule.DailyAt) && TimeOnly.TryParse(schedule.DailyAt, out var at))
        {
            var zone = Zone;
            var local = TimeZoneInfo.ConvertTimeFromUtc(utcNow, zone);
            var candidate = local.Date + at.ToTimeSpan();
            if (candidate <= local) candidate = candidate.AddDays(1);
            return TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(candidate, DateTimeKind.Unspecified), zone);
        }
        return utcNow.AddMinutes(Math.Max(1, schedule.IntervalMinutes ?? 60));
    }

    private static string Truncate(string value, int max) => value.Length <= max ? value : value[..max];
}

public static class Zones
{
    /// <summary>IANA or Windows zone id; UTC when unknown.</summary>
    public static TimeZoneInfo Find(string? id)
    {
        if (string.IsNullOrWhiteSpace(id)) return TimeZoneInfo.Utc;
        try { return TimeZoneInfo.FindSystemTimeZoneById(id); }
        catch (TimeZoneNotFoundException) { return TimeZoneInfo.Utc; }
        catch (InvalidTimeZoneException) { return TimeZoneInfo.Utc; }
    }

    /// <summary>Today's date in a zone.</summary>
    public static DateTime Today(string? id, DateTime utcNow) =>
        TimeZoneInfo.ConvertTimeFromUtc(utcNow, Find(id)).Date;
}

/// <summary>
/// Runs due jobs inside the API process. Each job runs in its own DI scope,
/// under a lease, and its outcome is written to job_runs.
/// </summary>
public sealed class JobRunnerService(
    IServiceScopeFactory scopes,
    IEnumerable<JobRegistration> registrations,
    JobOptions options,
    ILogger<JobRunnerService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Enabled)
        {
            logger.LogInformation("Background jobs are turned off on this instance (Jobs:Enabled = false).");
            return;
        }

        // Let migrations and seeding finish first.
        await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(Math.Max(5, options.PollSeconds)));
        do
        {
            try
            {
                await RunDueJobsAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                // A database outage must not stop the runner; it retries on the next tick.
                logger.LogWarning(ex, "Background job poll failed.");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task RunDueJobsAsync(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var store = scope.ServiceProvider.GetRequiredService<JobStore>();
        var schedules = await store.SchedulesAsync(ct);

        foreach (var schedule in schedules.Where(s => s.Enabled))
        {
            var registration = registrations.FirstOrDefault(r => r.Key == schedule.JobKey);
            if (registration is null) continue;
            if (!await store.TryClaimAsync(schedule.JobKey, ct)) continue;

            var runId = await store.StartRunAsync(schedule.JobKey, schedule.RunRequested ? "manual" : "schedule", ct);
            try
            {
                using var jobScope = scopes.CreateScope();
                var job = (IBackgroundJob)jobScope.ServiceProvider.GetRequiredService(registration.JobType);
                var result = await job.RunAsync(ct);
                await store.FinishRunAsync(runId, schedule, true, result.Items, result.Message, ct);
                logger.LogInformation("Job {Job} done: {Message}", schedule.JobKey, result.Message);
            }
            catch (Exception ex) when (!ct.IsCancellationRequested)
            {
                logger.LogError(ex, "Job {Job} failed.", schedule.JobKey);
                await store.FinishRunAsync(runId, schedule, false, 0, ex.Message, CancellationToken.None);
            }
        }
    }
}

/// <summary>Links a job key to its implementation type.</summary>
public sealed record JobRegistration(string Key, Type JobType);

public static class JobServiceCollectionExtensions
{
    public static IServiceCollection AddBackgroundJob<TJob>(this IServiceCollection services, string key)
        where TJob : class, IBackgroundJob
    {
        services.AddScoped<TJob>();
        services.AddSingleton(new JobRegistration(key, typeof(TJob)));
        return services;
    }
}
