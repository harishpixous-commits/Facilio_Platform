namespace Facilio.Model.Dtos;

// Shapes for Settings › Users, Roles, Approval, Space types, Billing config and
// Archive, plus Parking. The console reads these names as-is (PascalCase JSON).

public sealed class AdminUserItem
{
    public Guid Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Title { get; set; }
    public string? Phone { get; set; }
    public string Status { get; set; } = string.Empty;
    public string[] Roles { get; set; } = [];
    public Guid[] BuildingIds { get; set; } = [];
    public DateTime CreatedAt { get; set; }
    public DateTime? LastLoginAt { get; set; }
}

public sealed class AdminInviteUserRequest
{
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string[] Roles { get; set; } = [];
    public Guid[]? BuildingIds { get; set; }
}

public sealed class UpdateUserRequest
{
    public string? FullName { get; set; }
    public string[]? Roles { get; set; }
    public Guid[]? BuildingIds { get; set; }
    public string? Status { get; set; }
}

public sealed class InviteResult
{
    public Guid Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string TemporaryPassword { get; set; } = string.Empty;
}

public sealed class RolePermissionDto
{
    public string Key { get; set; } = string.Empty;
    public bool Allowed { get; set; }
    public string? Scope { get; set; }
}

public sealed class RoleItem
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsSystem { get; set; }
    public int UserCount { get; set; }
    public List<RolePermissionDto> Permissions { get; set; } = [];
}

public sealed class RoleSaveRequest
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public List<RolePermissionDto> Permissions { get; set; } = [];
}

public sealed class ApprovalRuleItem
{
    public Guid Id { get; set; }
    public string Module { get; set; } = string.Empty;
    public string Condition { get; set; } = string.Empty;
    public decimal Threshold { get; set; }
    public string ApproverRole { get; set; } = string.Empty;
    public bool Active { get; set; }
}

public sealed class ApprovalRuleRequest
{
    public string? Module { get; set; }
    public decimal? Threshold { get; set; }
    public string? ApproverRole { get; set; }
    public bool? Active { get; set; }
}

public sealed class SpaceConfigItem
{
    public Guid Id { get; set; }
    public Guid BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public string SpaceType { get; set; } = string.Empty;
    public decimal DefaultRatePerSqft { get; set; }
}

public sealed class SpaceConfigRequest
{
    public decimal? DefaultRatePerSqft { get; set; }
    public string? SpaceType { get; set; }
    public Guid? BuildingId { get; set; }
}

public sealed class BillingConfigItem
{
    public Guid Id { get; set; }
    public Guid BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public string BillingCycle { get; set; } = "monthly";
    public string InvoicePrefix { get; set; } = "INV";
    public int PaymentDueDays { get; set; } = 10;
    public decimal LateFeePct { get; set; }
    public decimal GstPct { get; set; } = 18;
    public bool AutoReminders { get; set; } = true;
    public int RemindBeforeDays { get; set; } = 3;
    public int BillingDay { get; set; } = 1;
}

public sealed class BillingConfigRequest
{
    public string? BillingCycle { get; set; }
    public string? InvoicePrefix { get; set; }
    public int? PaymentDueDays { get; set; }
    public decimal? LateFeePct { get; set; }
    public decimal? GstPct { get; set; }
    public bool? AutoReminders { get; set; }
    public int? RemindBeforeDays { get; set; }
    public int? BillingDay { get; set; }
}

public sealed class ArchivedItem
{
    public Guid Id { get; set; }
    public string EntityType { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public DateTime DeletedAt { get; set; }
    public string? DeletedByName { get; set; }
    public bool CanRestore { get; set; }
}

public sealed class RestoreRequest
{
    public string? EntityType { get; set; }
}

// ---------------------------------------------------------------- parking

public sealed class ParkingZoneItem
{
    public Guid Id { get; set; }
    public Guid BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public string ZoneCode { get; set; } = string.Empty;
    public string? LevelLabel { get; set; }
    public int TotalSlots { get; set; }
    public int OccupiedSlots { get; set; }
    public int AvailableSlots { get; set; }
    public int EvSlots { get; set; }
}

public sealed class ParkingSlotItem
{
    public Guid Id { get; set; }
    public Guid ZoneId { get; set; }
    public string? ZoneCode { get; set; }
    public string SlotNo { get; set; } = string.Empty;
    public string VehicleType { get; set; } = string.Empty;
    public bool IsEv { get; set; }
    public bool IsVip { get; set; }
    public string Status { get; set; } = string.Empty;
    public decimal HourlyRate { get; set; }
    public string? AllocatedTo { get; set; }
    public string? VehicleNo { get; set; }
}

public sealed class ParkingAllocationItem
{
    public Guid Id { get; set; }
    public Guid SlotId { get; set; }
    public string? SlotNo { get; set; }
    public string? ZoneCode { get; set; }
    public Guid? CustomerId { get; set; }
    public string? CustomerName { get; set; }
    public Guid? LeaseId { get; set; }
    public string? PersonName { get; set; }
    public string? VehicleNo { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string PaymentStatus { get; set; } = string.Empty;
}

public sealed class ParkingKpis
{
    public int TotalSlots { get; set; }
    public int Occupied { get; set; }
    public int Available { get; set; }
    public int Reserved { get; set; }
    public int EvSlots { get; set; }
    public decimal OccupancyPercent { get; set; }
}

public sealed class ParkingAllocationRequest
{
    public Guid SlotId { get; set; }
    public Guid? CustomerId { get; set; }
    public Guid? LeaseId { get; set; }
    public string? PersonName { get; set; }
    public string? VehicleNo { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
}

// ---------------------------------------------------------------- leads

public sealed class LeadListItem
{
    public Guid Id { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public string ContactName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Requirement { get; set; }
    public decimal EstimatedValue { get; set; }
    public string Stage { get; set; } = string.Empty;
    public Guid? OwnerId { get; set; }
    public string? OwnerName { get; set; }
    public int? AiScore { get; set; }
    public DateTime? NextFollowUpAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class LeadSaveRequest
{
    public string? CompanyName { get; set; }
    public string? ContactName { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Requirement { get; set; }
    public decimal? EstimatedValue { get; set; }
    public string? Stage { get; set; }
    public DateTime? NextFollowUpAt { get; set; }
    public Guid? OwnerId { get; set; }
}

public sealed class ContactUploadResult
{
    public int Imported { get; set; }
    public int Skipped { get; set; }
    public List<string> Errors { get; set; } = [];
}
