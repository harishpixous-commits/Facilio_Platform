using Facilio.BAL.Services;
using Facilio.DAL;

namespace Facilio.BAL.Jobs;

/// <summary>
/// Closes the visitor day (V051), per organisation in its own time zone:
/// guests expected on an earlier day who never arrived become no-shows, and the
/// hosts of guests still signed in after their visit was due to end are told,
/// so the front desk can check them out or find them.
/// </summary>
public sealed class VisitorsCloseDayJob(DbConnectionFactory factory, NotificationService notifications) : IBackgroundJob
{
    public string Key => "visitors.close_day";

    private sealed class Org
    {
        public Guid Id { get; set; }
        public string? Timezone { get; set; }
    }

    private sealed class Overstay
    {
        public Guid Id { get; set; }
        public Guid HostUserId { get; set; }
        public string VisitorNo { get; set; } = string.Empty;
        public string FullName { get; set; } = string.Empty;
        public string? BuildingName { get; set; }
    }

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        var orgs = await factory.QueryAsync<Org>("SELECT id AS Id, timezone AS Timezone FROM organizations", null, ct);
        int noShows = 0, told = 0;
        foreach (var org in orgs)
        {
            var zone = Zones.Find(org.Timezone);
            var today = Zones.Today(org.Timezone, DateTime.UtcNow);
            var dayStart = TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(today, DateTimeKind.Unspecified), zone);
            noShows += await factory.ExecuteAsync("""
                UPDATE visitors SET status = 'no_show'
                WHERE org_id = @OrgId AND status = 'expected' AND deleted_at IS NULL AND expected_at < @DayStart
                """, new { OrgId = org.Id, DayStart = dayStart }, ct);

            var overstays = await factory.QueryAsync<Overstay>("""
                SELECT v.id AS Id, v.host_user_id AS HostUserId, v.visitor_no AS VisitorNo, v.full_name AS FullName, b.name AS BuildingName
                FROM visitors v JOIN buildings b ON b.id = v.building_id
                WHERE v.org_id = @OrgId AND v.status = 'checked_in' AND v.deleted_at IS NULL AND v.host_user_id IS NOT NULL
                  AND v.expected_until IS NOT NULL AND v.expected_until < (NOW() AT TIME ZONE 'UTC')
                """, new { OrgId = org.Id }, ct);
            foreach (var v in overstays)
            {
                await notifications.NotifyAsync(org.Id, v.HostUserId, "operations", $"{v.FullName} is still signed in",
                    $"{v.VisitorNo} at {v.BuildingName} has not been checked out although the visit was due to end.", "visitors", v.Id, ct);
                told++;
            }
        }
        return new JobResult(noShows + told,
            noShows + told == 0 ? "No missed or overstaying visitors." : $"{noShows} no-show(s) recorded; {told} host(s) told about guests still signed in.");
    }
}
