namespace Facilio.Model.Dtos;

// ---- Visitors (/api/v1/visitors, milestone J, V051) ----

public sealed class VisitorQuery
{
    /// <summary>today (default), upcoming, onsite or history.</summary>
    public string? View { get; set; }
    public Guid? BuildingId { get; set; }
    public string? Status { get; set; }
    public string? Search { get; set; }
    /// <summary>History only: organisation calendar days, both ends included.</summary>
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 50;
}

public sealed class VisitorListItem
{
    public Guid Id { get; set; }
    public string VisitorNo { get; set; } = string.Empty;
    public Guid BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? CompanyName { get; set; }
    public string Purpose { get; set; } = "meeting";
    public Guid? HostUserId { get; set; }
    public Guid? HostCustomerId { get; set; }
    /// <summary>The host person, then the tenant company they belong to.</summary>
    public string? HostLabel { get; set; }
    public DateTime ExpectedAt { get; set; }
    public DateTime? ExpectedUntil { get; set; }
    public string Status { get; set; } = "expected";
    public string? VehicleNo { get; set; }
    public string? Notes { get; set; }
    public DateTime? CheckedInAt { get; set; }
    public DateTime? CheckedOutAt { get; set; }
    public string? CancelReason { get; set; }
    /// <summary>Still signed in after the visit was due to end.</summary>
    public bool Overstaying { get; set; }
    /// <summary>Expected time has passed and they have not arrived.</summary>
    public bool Late { get; set; }
    public string BadgeToken { get; set; } = string.Empty;
    public IReadOnlyList<string> Actions { get; set; } = [];
}

public sealed class VisitorKpis
{
    public int ExpectedToday { get; set; }
    public int OnSite { get; set; }
    public int CheckedOutToday { get; set; }
    public int Overstaying { get; set; }
    public int NoShowsThisWeek { get; set; }
}

public sealed class VisitorRequest
{
    public Guid? BuildingId { get; set; }
    public string? FullName { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? CompanyName { get; set; }
    public string? Purpose { get; set; }
    public Guid? HostUserId { get; set; }
    public Guid? HostCustomerId { get; set; }
    public string? HostName { get; set; }
    /// <summary>UTC. Empty for a walk-in (now).</summary>
    public DateTime? ExpectedAt { get; set; }
    public DateTime? ExpectedUntil { get; set; }
    public string? VehicleNo { get; set; }
    public string? Notes { get; set; }
    /// <summary>Walk-in: register and check in at once.</summary>
    public bool CheckInNow { get; set; }
    /// <summary>Email the visitor their pass (needs outgoing mail).</summary>
    public bool SendPass { get; set; }
}

public sealed class VisitorActionRequest
{
    public string? Reason { get; set; }
}

public sealed class VisitorOptions
{
    public IReadOnlyList<OptionItem> Buildings { get; set; } = [];
    public IReadOnlyList<OptionItem> Hosts { get; set; } = [];
    public IReadOnlyList<OptionItem> Companies { get; set; } = [];
}

/// <summary>What a badge or a scanned pass shows (no contact details).</summary>
public sealed class VisitorPass
{
    public Guid Id { get; set; }
    public string VisitorNo { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? CompanyName { get; set; }
    public string? HostLabel { get; set; }
    public string? BuildingName { get; set; }
    public string? OrgName { get; set; }
    public DateTime ExpectedAt { get; set; }
    public DateTime? ExpectedUntil { get; set; }
    public string Status { get; set; } = "expected";
    public string BadgeToken { get; set; } = string.Empty;
    /// <summary>The organisation's logo (a signed link) and accent colour, from Settings › Organisation.</summary>
    public string? LogoUrl { get; set; }
    public string AccentColor { get; set; } = "#0e3aab";
}

// ---- Bookings (/api/v1/bookings, /api/v1/booking-resources) ----

public sealed class ResourceDto
{
    public Guid Id { get; set; }
    public Guid BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public Guid? FloorId { get; set; }
    public string? FloorLabel { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Kind { get; set; } = "meeting_room";
    public int Capacity { get; set; }
    public string? Amenities { get; set; }
    /// <summary>HH:mm, organisation time.</summary>
    public string OpenFrom { get; set; } = "08:00";
    public string OpenTo { get; set; } = "20:00";
    public decimal MaxHours { get; set; }
    public bool Active { get; set; }
}

public sealed class ResourceRequest
{
    public Guid? BuildingId { get; set; }
    public Guid? FloorId { get; set; }
    public string? Name { get; set; }
    public string? Kind { get; set; }
    public int? Capacity { get; set; }
    public string? Amenities { get; set; }
    public string? OpenFrom { get; set; }
    public string? OpenTo { get; set; }
    public decimal? MaxHours { get; set; }
    public bool? Active { get; set; }
}

public sealed class BookingQuery
{
    /// <summary>An organisation calendar day (the day grid). Default today.</summary>
    public DateTime? Date { get; set; }
    public Guid? BuildingId { get; set; }
    public string? Kind { get; set; }
    /// <summary>Only my bookings, from today on.</summary>
    public bool Mine { get; set; }
}

public sealed class BookingDto
{
    public Guid Id { get; set; }
    public string BookingNo { get; set; } = string.Empty;
    public Guid ResourceId { get; set; }
    public string ResourceName { get; set; } = string.Empty;
    public string? BuildingName { get; set; }
    public string Title { get; set; } = string.Empty;
    public Guid BookedBy { get; set; }
    public string? BookedByName { get; set; }
    public Guid? CustomerId { get; set; }
    public string? CustomerName { get; set; }
    public DateTime StartsAt { get; set; }
    public DateTime EndsAt { get; set; }
    public int Attendees { get; set; }
    public string? Notes { get; set; }
    public string Status { get; set; } = "confirmed";
    public string? CancelReason { get; set; }
    /// <summary>The signed-in person may cancel it (their own, or bookings.edit).</summary>
    public bool CanCancel { get; set; }
}

public sealed class BookingDay
{
    public DateTime Date { get; set; }
    /// <summary>UTC start and end of the organisation day, for drawing the grid.</summary>
    public DateTime DayStartUtc { get; set; }
    public DateTime DayEndUtc { get; set; }
    public IReadOnlyList<ResourceDto> Resources { get; set; } = [];
    public IReadOnlyList<BookingDto> Bookings { get; set; } = [];
}

public sealed class BookingRequest
{
    public Guid? ResourceId { get; set; }
    public string? Title { get; set; }
    /// <summary>UTC.</summary>
    public DateTime? StartsAt { get; set; }
    public DateTime? EndsAt { get; set; }
    public int? Attendees { get; set; }
    public Guid? CustomerId { get; set; }
    public string? Notes { get; set; }
}

public sealed class BookingKpis
{
    public int BookingsToday { get; set; }
    public int RoomsFreeNow { get; set; }
    public int RoomsTotal { get; set; }
    public int MyUpcoming { get; set; }
    /// <summary>Share of open hours booked today across rooms and desks.</summary>
    public decimal UtilisationToday { get; set; }
}
