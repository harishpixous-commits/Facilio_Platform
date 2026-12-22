using System.Globalization;
using Dapper;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Npgsql;

namespace Facilio.BAL.Services;

/// <summary>
/// Meeting room, desk and amenity booking (milestone J, V051).
/// A booking must sit inside the resource's opening hours on one organisation
/// day, last no longer than its maximum, fit its capacity and not overlap another
/// confirmed booking. The overlap check runs while the resource row is locked
/// (SELECT … FOR UPDATE), so two people booking the same slot at once cannot both
/// succeed. People cancel their own bookings; bookings.edit may cancel anyone's.
/// </summary>
public sealed class BookingService(DbConnectionFactory factory, NumberingService numbering,
    NotificationService notifications, AuditService audit)
{
    public static readonly string[] Kinds = ["meeting_room", "desk", "amenity"];
    private const int MaxDaysAhead = 90;

    private const string ResourceSelect = """
        SELECT r.id AS Id, r.building_id AS BuildingId, b.name AS BuildingName, r.floor_id AS FloorId, f.label AS FloorLabel,
               r.name AS Name, r.kind AS Kind, r.capacity AS Capacity, r.amenities AS Amenities,
               to_char(r.open_from, 'HH24:MI') AS OpenFrom, to_char(r.open_to, 'HH24:MI') AS OpenTo,
               r.max_hours AS MaxHours, r.active AS Active
        FROM bookable_resources r
        JOIN buildings b ON b.id = r.building_id
        LEFT JOIN floors f ON f.id = r.floor_id
        """;

    private const string BookingSelect = """
        SELECT k.id AS Id, k.booking_no AS BookingNo, k.resource_id AS ResourceId, r.name AS ResourceName, b.name AS BuildingName,
               k.title AS Title, k.booked_by AS BookedBy, u.full_name AS BookedByName, k.customer_id AS CustomerId, c.name AS CustomerName,
               k.starts_at AS StartsAt, k.ends_at AS EndsAt, k.attendees AS Attendees, k.notes AS Notes,
               k.status AS Status, k.cancel_reason AS CancelReason
        FROM bookings k
        JOIN bookable_resources r ON r.id = k.resource_id
        JOIN buildings b ON b.id = r.building_id
        JOIN users u ON u.id = k.booked_by
        LEFT JOIN customers c ON c.id = k.customer_id
        """;

    private async Task<TimeZoneInfo> ZoneAsync(Guid orgId, CancellationToken ct) =>
        Jobs.Zones.Find(await factory.ScalarAsync<string>("SELECT timezone FROM organizations WHERE id = @Id", new { Id = orgId }, ct));

    private static DateTime ToUtc(DateTime local, TimeZoneInfo zone) =>
        TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(local, DateTimeKind.Unspecified), zone);

    private static DateTime ToLocal(DateTime utc, TimeZoneInfo zone) =>
        TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), zone);

    // ----------------------------------------------------------- resources

    public async Task<IReadOnlyList<ResourceDto>> ResourcesAsync(Guid orgId, Guid? buildingId, string? kind, bool includeInactive,
        CancellationToken ct = default)
    {
        var where = " WHERE r.org_id = @OrgId AND r.deleted_at IS NULL";
        if (!includeInactive) where += " AND r.active = 1";
        if (buildingId.HasValue) where += " AND r.building_id = @BuildingId";
        if (!string.IsNullOrWhiteSpace(kind) && Kinds.Contains(kind)) where += " AND r.kind = @Kind";
        return await factory.QueryAsync<ResourceDto>(
            $"{ResourceSelect}{where} ORDER BY b.name, array_position(ARRAY['meeting_room','desk','amenity'], r.kind), r.name",
            new { OrgId = orgId, BuildingId = buildingId, Kind = kind }, ct);
    }

    public async Task<ServiceResult<ResourceDto>> SaveResourceAsync(Guid orgId, Guid? id, ResourceRequest r, Guid userId,
        CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        var name = r.Name?.Trim();
        if (string.IsNullOrEmpty(name)) errors["Name"] = "Give the room or desk a name.";
        else if (name.Length > 120) errors["Name"] = "At most 120 characters.";
        if (id is null && r.BuildingId is null) errors["BuildingId"] = "Choose a building.";
        var kind = string.IsNullOrWhiteSpace(r.Kind) ? "meeting_room" : r.Kind.Trim().ToLowerInvariant();
        if (!Kinds.Contains(kind)) errors["Kind"] = "Choose meeting room, desk or amenity.";
        var capacity = r.Capacity ?? (kind == "desk" ? 1 : 6);
        if (capacity is < 1 or > 500) errors["Capacity"] = "Between 1 and 500 people.";
        if (!TimeSpan.TryParseExact(r.OpenFrom ?? "08:00", "hh\\:mm", CultureInfo.InvariantCulture, out var from)) errors["OpenFrom"] = "Use HH:mm, for example 08:00.";
        if (!TimeSpan.TryParseExact(r.OpenTo ?? "20:00", "hh\\:mm", CultureInfo.InvariantCulture, out var to)) errors["OpenTo"] = "Use HH:mm, for example 20:00.";
        if (!errors.ContainsKey("OpenFrom") && !errors.ContainsKey("OpenTo") && to <= from) errors["OpenTo"] = "Must be after the opening time.";
        var maxHours = r.MaxHours ?? 4m;
        if (maxHours <= 0 || maxHours > 24) errors["MaxHours"] = "Between 0.5 and 24 hours.";
        if (errors.Count > 0) return ServiceResult<ResourceDto>.Fail("validation_failed", "Check the highlighted fields.", 400, errors);

        if (r.BuildingId.HasValue)
        {
            var ok = await factory.ScalarAsync<int>("SELECT COUNT(1) FROM buildings WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL",
                new { Id = r.BuildingId, OrgId = orgId }, ct);
            if (ok == 0) return ServiceResult<ResourceDto>.Fail("validation_failed", "That building does not exist.", 400,
                new Dictionary<string, string> { ["BuildingId"] = "Choose one of your buildings." });
        }
        if (r.FloorId.HasValue)
        {
            var ok = await factory.ScalarAsync<int>("SELECT COUNT(1) FROM floors WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL",
                new { Id = r.FloorId, OrgId = orgId }, ct);
            if (ok == 0) return ServiceResult<ResourceDto>.Fail("validation_failed", "That floor does not exist.", 400,
                new Dictionary<string, string> { ["FloorId"] = "Choose a floor of this building." });
        }

        var args = new
        {
            Id = id ?? Guid.NewGuid(), OrgId = orgId, r.BuildingId, r.FloorId, Name = name, Kind = kind, Capacity = capacity,
            Amenities = string.IsNullOrWhiteSpace(r.Amenities) ? null : r.Amenities.Trim(), From = from, To = to, MaxHours = maxHours,
            Active = r.Active ?? true, UserId = userId
        };
        try
        {
            if (id is null)
            {
                await factory.ExecuteAsync("""
                    INSERT INTO bookable_resources (id, org_id, building_id, floor_id, name, kind, capacity, amenities, open_from, open_to, max_hours, active, created_by)
                    VALUES (@Id, @OrgId, @BuildingId, @FloorId, @Name, @Kind, @Capacity, @Amenities, @From, @To, @MaxHours, @Active, @UserId)
                    """, args, ct);
            }
            else
            {
                var changed = await factory.ExecuteAsync("""
                    UPDATE bookable_resources SET building_id = COALESCE(@BuildingId, building_id), floor_id = @FloorId, name = @Name, kind = @Kind,
                           capacity = @Capacity, amenities = @Amenities, open_from = @From, open_to = @To, max_hours = @MaxHours, active = @Active
                    WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL
                    """, args, ct);
                if (changed == 0) return ServiceResult<ResourceDto>.Fail("not_found", "Room or desk not found.", 404);
            }
        }
        catch (Npgsql.PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            return ServiceResult<ResourceDto>.Fail("conflict", "This building already has a room or desk with that name.", 409,
                new Dictionary<string, string> { ["Name"] = "Choose another name." });
        }
        await audit.WriteAsync(orgId, userId, "bookings", id is null ? "create" : "update", "bookable_resources", args.Id,
            $"{(id is null ? "Added" : "Updated")} {kind.Replace('_', ' ')} {name}", ct: ct);
        var saved = await factory.QuerySingleAsync<ResourceDto>($"{ResourceSelect} WHERE r.id = @Id", new { args.Id }, ct);
        return ServiceResult<ResourceDto>.Success(saved!);
    }

    // ------------------------------------------------------------ the day

    public async Task<BookingDay> DayAsync(Guid orgId, BookingQuery q, Guid userId, bool canManage, CancellationToken ct = default)
    {
        var zone = await ZoneAsync(orgId, ct);
        var date = (q.Date ?? Jobs.Zones.Today(zone.Id, DateTime.UtcNow)).Date;
        var start = ToUtc(date, zone);
        var end = ToUtc(date.AddDays(1), zone);
        var resources = await ResourcesAsync(orgId, q.BuildingId, q.Kind, false, ct);
        var bookings = await factory.QueryAsync<BookingDto>($"""
            {BookingSelect}
            WHERE k.org_id = @OrgId AND k.status = 'confirmed' AND k.starts_at < @End AND k.ends_at > @Start
              AND r.deleted_at IS NULL AND r.active = 1
              {(q.BuildingId.HasValue ? "AND r.building_id = @BuildingId" : "")}
              {(!string.IsNullOrWhiteSpace(q.Kind) && Kinds.Contains(q.Kind) ? "AND r.kind = @Kind" : "")}
            ORDER BY k.starts_at
            """, new { OrgId = orgId, Start = start, End = end, q.BuildingId, q.Kind }, ct);
        Mark(bookings, userId, canManage);
        return new BookingDay { Date = date, DayStartUtc = start, DayEndUtc = end, Resources = resources, Bookings = bookings };
    }

    public async Task<IReadOnlyList<BookingDto>> MineAsync(Guid orgId, Guid userId, CancellationToken ct = default)
    {
        var rows = await factory.QueryAsync<BookingDto>($"""
            {BookingSelect}
            WHERE k.org_id = @OrgId AND k.booked_by = @UserId AND k.ends_at > (NOW() AT TIME ZONE 'UTC')
            ORDER BY k.status = 'cancelled', k.starts_at
            LIMIT 100
            """, new { OrgId = orgId, UserId = userId }, ct);
        Mark(rows, userId, false);
        return rows;
    }

    private static void Mark(IEnumerable<BookingDto> rows, Guid userId, bool canManage)
    {
        var now = DateTime.UtcNow;
        foreach (var b in rows)
            b.CanCancel = b.Status == "confirmed" && b.EndsAt > now && (b.BookedBy == userId || canManage);
    }

    public async Task<BookingKpis> KpisAsync(Guid orgId, Guid? buildingId, Guid userId, CancellationToken ct = default)
    {
        var zone = await ZoneAsync(orgId, ct);
        var date = Jobs.Zones.Today(zone.Id, DateTime.UtcNow);
        var start = ToUtc(date, zone);
        var end = ToUtc(date.AddDays(1), zone);
        var b = buildingId.HasValue ? " AND r.building_id = @BuildingId" : "";
        var args = new { OrgId = orgId, Start = start, End = end, BuildingId = buildingId, UserId = userId };
        var k = await factory.QuerySingleAsync<BookingKpis>($"""
            SELECT
              (SELECT COUNT(1) FROM bookings k JOIN bookable_resources r ON r.id = k.resource_id
                WHERE k.org_id = @OrgId AND k.status = 'confirmed' AND k.starts_at < @End AND k.ends_at > @Start{b}) AS BookingsToday,
              (SELECT COUNT(1) FROM bookable_resources r WHERE r.org_id = @OrgId AND r.active = 1 AND r.deleted_at IS NULL AND r.kind = 'meeting_room'{b}) AS RoomsTotal,
              (SELECT COUNT(1) FROM bookable_resources r WHERE r.org_id = @OrgId AND r.active = 1 AND r.deleted_at IS NULL AND r.kind = 'meeting_room'{b}
                 AND NOT EXISTS (SELECT 1 FROM bookings k WHERE k.resource_id = r.id AND k.status = 'confirmed'
                                 AND k.starts_at <= (NOW() AT TIME ZONE 'UTC') AND k.ends_at > (NOW() AT TIME ZONE 'UTC'))) AS RoomsFreeNow,
              (SELECT COUNT(1) FROM bookings k WHERE k.org_id = @OrgId AND k.booked_by = @UserId AND k.status = 'confirmed' AND k.ends_at > (NOW() AT TIME ZONE 'UTC')) AS MyUpcoming
            """, args, ct) ?? new BookingKpis();

        // Utilisation: booked minutes inside opening hours, over open minutes, for active rooms and desks today.
        var open = await factory.ScalarAsync<decimal?>($"""
            SELECT SUM(EXTRACT(EPOCH FROM (r.open_to - r.open_from)) / 60) FROM bookable_resources r
            WHERE r.org_id = @OrgId AND r.active = 1 AND r.deleted_at IS NULL{b}
            """, args, ct) ?? 0m;
        var booked = await factory.ScalarAsync<decimal?>($"""
            SELECT SUM(FLOOR(EXTRACT(EPOCH FROM ((LEAST(k.ends_at, @End)) - (GREATEST(k.starts_at, @Start)))) / 60)::bigint)
            FROM bookings k JOIN bookable_resources r ON r.id = k.resource_id
            WHERE k.org_id = @OrgId AND k.status = 'confirmed' AND k.starts_at < @End AND k.ends_at > @Start AND r.active = 1{b}
            """, args, ct) ?? 0m;
        k.UtilisationToday = open > 0 ? Math.Round(Math.Min(100m, booked * 100m / open), 1) : 0m;
        return k;
    }

    // --------------------------------------------------------------- book

    private sealed class LockedResource
    {
        public string Name { get; set; } = string.Empty;
        public string Kind { get; set; } = string.Empty;
        public int Capacity { get; set; }
        public TimeSpan OpenFrom { get; set; }
        public TimeSpan OpenTo { get; set; }
        public decimal MaxHours { get; set; }
        public bool Active { get; set; }
    }

    private sealed class Clash
    {
        public string BookingNo { get; set; } = string.Empty;
        public string? BookedByName { get; set; }
        public DateTime StartsAt { get; set; }
        public DateTime EndsAt { get; set; }
    }

    public async Task<ServiceResult<BookingDto>> CreateAsync(Guid orgId, Guid userId, BookingRequest r, CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        var title = r.Title?.Trim();
        if (string.IsNullOrEmpty(title)) errors["Title"] = "Say what the booking is for.";
        else if (title.Length > 160) errors["Title"] = "At most 160 characters.";
        if (r.ResourceId is null) errors["ResourceId"] = "Choose a room or desk.";
        if (r.StartsAt is null) errors["StartsAt"] = "Choose a start time.";
        if (r.EndsAt is null) errors["EndsAt"] = "Choose an end time.";
        if (errors.Count > 0) return ServiceResult<BookingDto>.Fail("validation_failed", "Check the highlighted fields.", 400, errors);

        var startsAt = DateTime.SpecifyKind(r.StartsAt!.Value, DateTimeKind.Utc);
        var endsAt = DateTime.SpecifyKind(r.EndsAt!.Value, DateTimeKind.Utc);
        var now = DateTime.UtcNow;
        if (endsAt <= startsAt) errors["EndsAt"] = "The booking must end after it starts.";
        if (startsAt < now.AddMinutes(-5)) errors["StartsAt"] = "You cannot book a time that has passed.";
        if (startsAt > now.AddDays(MaxDaysAhead)) errors["StartsAt"] = $"Book at most {MaxDaysAhead} days ahead.";
        var attendees = r.Attendees ?? 1;
        if (attendees < 1) errors["Attendees"] = "At least one person.";
        if (errors.Count > 0) return ServiceResult<BookingDto>.Fail("validation_failed", "Check the highlighted fields.", 400, errors);

        if (r.CustomerId.HasValue)
        {
            var ok = await factory.ScalarAsync<int>("SELECT COUNT(1) FROM customers WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL",
                new { Id = r.CustomerId, OrgId = orgId }, ct);
            if (ok == 0) return ServiceResult<BookingDto>.Fail("validation_failed", "That company is not one of your tenants.", 400,
                new Dictionary<string, string> { ["CustomerId"] = "Choose a tenant company." });
        }

        var zone = await ZoneAsync(orgId, ct);
        var number = await numbering.NextAsync(orgId, "bookings", "booking_no", "BK", 5, false, ct);
        var id = Guid.NewGuid();

        await using var connection = await factory.OpenAsync(ct);
        await using var tx = await connection.BeginTransactionAsync(ct);
        // Lock the resource so a second booking for it waits until this one is decided.
        var res = await connection.QuerySingleOrDefaultAsync<LockedResource>(new CommandDefinition("""
            SELECT name AS Name, kind AS Kind, capacity AS Capacity, open_from AS OpenFrom, open_to AS OpenTo, max_hours AS MaxHours, active AS Active
            FROM bookable_resources WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL FOR UPDATE
            """, new { Id = r.ResourceId, OrgId = orgId }, tx, cancellationToken: ct));
        if (res is null) return ServiceResult<BookingDto>.Fail("not_found", "Room or desk not found.", 404);
        if (!res.Active) return ServiceResult<BookingDto>.Fail("invalid_state", $"{res.Name} is not open for booking.", 409);

        var localStart = ToLocal(startsAt, zone);
        var localEnd = ToLocal(endsAt, zone);
        var hours = (decimal)(endsAt - startsAt).TotalHours;
        if (localEnd.Date != localStart.Date && !(localEnd.Date == localStart.Date.AddDays(1) && localEnd.TimeOfDay == TimeSpan.Zero))
            errors["EndsAt"] = "A booking must start and end on the same day.";
        else if (localStart.TimeOfDay < res.OpenFrom || (localEnd.TimeOfDay == TimeSpan.Zero ? TimeSpan.FromHours(24) : localEnd.TimeOfDay) > res.OpenTo)
            errors["StartsAt"] = $"{res.Name} can be booked between {res.OpenFrom:hh\\:mm} and {res.OpenTo:hh\\:mm}.";
        if (hours > res.MaxHours) errors["EndsAt"] = $"{res.Name} can be booked for at most {res.MaxHours:0.#} hours at a time.";
        if (attendees > res.Capacity) errors["Attendees"] = $"{res.Name} holds {res.Capacity} {(res.Capacity == 1 ? "person" : "people")}.";
        if (errors.Count > 0) return ServiceResult<BookingDto>.Fail("validation_failed", "Check the highlighted fields.", 400, errors);

        var clash = await connection.QueryFirstOrDefaultAsync<Clash>(new CommandDefinition("""
            SELECT k.booking_no AS BookingNo, u.full_name AS BookedByName, k.starts_at AS StartsAt, k.ends_at AS EndsAt
            FROM bookings k JOIN users u ON u.id = k.booked_by
            WHERE k.resource_id = @ResourceId AND k.status = 'confirmed' AND k.starts_at < @Ends AND k.ends_at > @Starts
            ORDER BY k.starts_at LIMIT 1
            """, new { r.ResourceId, Starts = startsAt, Ends = endsAt }, tx, cancellationToken: ct));
        if (clash is not null)
        {
            var from = ToLocal(clash.StartsAt, zone);
            var to = ToLocal(clash.EndsAt, zone);
            return ServiceResult<BookingDto>.Fail("conflict",
                $"{res.Name} is already booked {from:HH\\:mm}–{to:HH\\:mm} ({clash.BookingNo}{(clash.BookedByName is null ? "" : " by " + clash.BookedByName)}). Choose another time or room.", 409,
                new Dictionary<string, string> { ["StartsAt"] = "This time overlaps another booking." });
        }

        await connection.ExecuteAsync(new CommandDefinition("""
            INSERT INTO bookings (id, org_id, booking_no, resource_id, title, booked_by, customer_id, starts_at, ends_at, attendees, notes)
            VALUES (@Id, @OrgId, @No, @ResourceId, @Title, @UserId, @CustomerId, @Starts, @Ends, @Attendees, @Notes)
            """, new
        {
            Id = id, OrgId = orgId, No = number, r.ResourceId, Title = title, UserId = userId, r.CustomerId,
            Starts = startsAt, Ends = endsAt, Attendees = attendees,
            Notes = string.IsNullOrWhiteSpace(r.Notes) ? null : r.Notes.Trim()[..Math.Min(500, r.Notes.Trim().Length)]
        }, tx, cancellationToken: ct));
        await tx.CommitAsync(ct);

        await audit.WriteAsync(orgId, userId, "bookings", "create", "bookings", id,
            $"{number} {res.Name} {localStart:dd MMM HH:mm}–{localEnd:HH:mm}: {title}", ct: ct);
        var saved = (await factory.QuerySingleAsync<BookingDto>($"{BookingSelect} WHERE k.id = @Id", new { Id = id }, ct))!;
        Mark([saved], userId, false);
        return ServiceResult<BookingDto>.Success(saved);
    }

    public async Task<ServiceResult<BookingDto>> CancelAsync(Guid orgId, Guid id, Guid userId, bool canManage, string? reason,
        CancellationToken ct = default)
    {
        var booking = await factory.QuerySingleAsync<BookingDto>($"{BookingSelect} WHERE k.id = @Id AND k.org_id = @OrgId", new { Id = id, OrgId = orgId }, ct);
        // Someone else's booking is invisible to people who cannot manage bookings.
        if (booking is null || (booking.BookedBy != userId && !canManage))
            return ServiceResult<BookingDto>.Fail("not_found", "Booking not found.", 404);
        if (booking.Status != "confirmed") return ServiceResult<BookingDto>.Fail("invalid_state", "This booking is already cancelled.", 409);
        if (booking.EndsAt <= DateTime.UtcNow) return ServiceResult<BookingDto>.Fail("invalid_state", "This booking has already ended.", 409);
        var why = reason?.Trim();
        if (booking.BookedBy != userId && string.IsNullOrEmpty(why))
            return ServiceResult<BookingDto>.Fail("validation_failed", "Say why you are cancelling someone else's booking.", 400,
                new Dictionary<string, string> { ["Reason"] = "Enter a reason; the person who booked will see it." });

        var changed = await factory.ExecuteAsync("""
            UPDATE bookings SET status = 'cancelled', cancel_reason = @Reason, cancelled_by = @UserId, cancelled_at = (NOW() AT TIME ZONE 'UTC')
            WHERE id = @Id AND org_id = @OrgId AND status = 'confirmed'
            """, new { Id = id, OrgId = orgId, UserId = userId, Reason = string.IsNullOrEmpty(why) ? null : why[..Math.Min(300, why.Length)] }, ct);
        if (changed == 0) return ServiceResult<BookingDto>.Fail("invalid_state", "This booking is already cancelled.", 409);

        await audit.WriteAsync(orgId, userId, "bookings", "cancel", "bookings", id, $"{booking.BookingNo} {booking.ResourceName} cancelled", ct: ct);
        if (booking.BookedBy != userId)
        {
            var zone = await ZoneAsync(orgId, ct);
            await notifications.NotifyAsync(orgId, booking.BookedBy, "operations", $"Booking {booking.BookingNo} was cancelled",
                $"{booking.ResourceName}, {ToLocal(booking.StartsAt, zone):dd MMM HH:mm}: {why}", "bookings", id, ct);
        }
        var updated = (await factory.QuerySingleAsync<BookingDto>($"{BookingSelect} WHERE k.id = @Id", new { Id = id }, ct))!;
        Mark([updated], userId, canManage);
        return ServiceResult<BookingDto>.Success(updated);
    }
}
