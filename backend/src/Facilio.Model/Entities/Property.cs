using Facilio.Model.Common;

namespace Facilio.Model.Entities;

[Table("floors", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class Floor : Entity
{
    public Guid BuildingId { get; set; }
    public int LevelNo { get; set; }
    public string Label { get; set; } = string.Empty;
    public Guid? PlanFileId { get; set; }
}

[Table("space_types", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class SpaceType : Entity
{
    public string Name { get; set; } = string.Empty;
    public decimal DefaultRatePerSqft { get; set; }
}

[Table("spaces", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy | EntityTraits.Numbered)]
public sealed class Space : Entity
{
    public Guid BuildingId { get; set; }
    public Guid? FloorId { get; set; }
    public string Code { get; set; } = string.Empty;
    public Guid? SpaceTypeId { get; set; }
    public decimal AreaSqft { get; set; }
    public decimal BaseRent { get; set; }
    public string Status { get; set; } = "available";
    public DateTime? AvailableFrom { get; set; }
    public DateTime? VacantSince { get; set; }
    public Guid? CurrentCustomerId { get; set; }
    public int? MaxOccupancy { get; set; }
}

[Table("parking_zones", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class ParkingZone : Entity
{
    public Guid BuildingId { get; set; }
    public string ZoneCode { get; set; } = string.Empty;
    public string? LevelLabel { get; set; }
}

[Table("parking_slots", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy | EntityTraits.Numbered)]
public sealed class ParkingSlot : Entity
{
    public Guid ZoneId { get; set; }
    public string SlotNo { get; set; } = string.Empty;
    public string VehicleType { get; set; } = "four_wheeler";
    public bool IsEv { get; set; }
    public bool IsVip { get; set; }
    public string Status { get; set; } = "available";
    public decimal HourlyRate { get; set; }
}

[Table("parking_rates", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class ParkingRate : Entity
{
    public Guid BuildingId { get; set; }
    public string VehicleType { get; set; } = "four_wheeler";
    public decimal HourlyRate { get; set; }
}

[Table("parking_allocations", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class ParkingAllocation : Entity
{
    public Guid SlotId { get; set; }
    public Guid? CustomerId { get; set; }
    public Guid? LeaseId { get; set; }
    public string? PersonName { get; set; }
    public string? VehicleNo { get; set; }
    public string Status { get; set; } = "requested";
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public Guid? ApprovedBy { get; set; }
    public string PaymentStatus { get; set; } = "pending";
}

[Table("space_requirements", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class SpaceRequirement : Entity
{
    public Guid? CustomerId { get; set; }
    public Guid? BuildingId { get; set; }
    public decimal RequiredAreaSqft { get; set; }
    public Guid? PreferredFloorId { get; set; }
    public Guid? SpaceTypeId { get; set; }
    public DateTime? MoveInDate { get; set; }
    public int? OccupancyPeople { get; set; }
    public decimal? BudgetPerMonth { get; set; }
    public int? LeaseTermMonths { get; set; }
    public bool ParkingRequired { get; set; }
    public int Parking2wSlots { get; set; }
    public int Parking4wSlots { get; set; }
    public string? Notes { get; set; }
}
