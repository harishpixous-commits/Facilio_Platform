using Facilio.Model.Common;

namespace Facilio.Model.Entities;

[Table("organizations", EntityTraits.Audit)]
public sealed class Organization : Entity
{
    public string Name { get; set; } = string.Empty;
    public string Timezone { get; set; } = "Asia/Kolkata";
    public string Currency { get; set; } = "INR";
    public string? Plan { get; set; }
    public string Status { get; set; } = "active";
}

[Table("files", EntityTraits.OrgScoped | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class StoredFile : Entity
{
    public string StorageKey { get; set; } = string.Empty;
    public string Filename { get; set; } = string.Empty;
    public string MimeType { get; set; } = "application/octet-stream";
    public long SizeBytes { get; set; }
    public string? Checksum { get; set; }
    public string VirusScan { get; set; } = "pending";
}

[Table("users", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class User : Entity
{
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? PasswordHash { get; set; }
    public string? Title { get; set; }
    public string Status { get; set; } = "invited";
    public bool MfaEnabled { get; set; }
    public string Language { get; set; } = "en";
    public DateTime? LastLoginAt { get; set; }
    public int FailedAttempts { get; set; }
    public DateTime? LockedUntil { get; set; }
    public Guid? AvatarFileId { get; set; }
}

[Table("roles", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class Role : Entity
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsSystem { get; set; }
    public string Scope { get; set; } = "organization";
}

[Table("permissions", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class Permission : Entity
{
    public string Module { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string PermKey { get; set; } = string.Empty;
    public string? Label { get; set; }
}

[Table("role_permissions", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class RolePermission : Entity
{
    public Guid RoleId { get; set; }
    public Guid PermissionId { get; set; }
    public string ScopeRule { get; set; } = "all";
}

[Table("buildings", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy | EntityTraits.Numbered)]
public sealed class Building : Entity
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Type { get; set; } = "commercial";
    public string Status { get; set; } = "active";
    public string AddressLine1 { get; set; } = string.Empty;
    public string? AddressLine2 { get; set; }
    public string City { get; set; } = string.Empty;
    public string State { get; set; } = string.Empty;
    public string Country { get; set; } = "India";
    public string? Pincode { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? RegisteredOwner { get; set; }
    public string? ManagementCompany { get; set; }
    public Guid? BuildingManagerId { get; set; }
    public string? ManagementContact { get; set; }
    public int? TotalFloors { get; set; }
    public decimal? BuiltUpAreaSqft { get; set; }
    public decimal? SaleableAreaSqft { get; set; }
    public decimal? GpsLat { get; set; }
    public decimal? GpsLng { get; set; }
    public Guid? LogoFileId { get; set; }
    public Guid? FaviconFileId { get; set; }
    /// <summary>Random token behind the public tenant service portal link /portal/{token} (V021).</summary>
    public string? PortalToken { get; set; }
}

[Table("building_documents", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class BuildingDocument : Entity
{
    public Guid BuildingId { get; set; }
    public string DocType { get; set; } = "other";
    public string Title { get; set; } = string.Empty;
    public Guid FileId { get; set; }
    public DateTime? ValidFrom { get; set; }
    public DateTime? ValidTo { get; set; }
    public string Status { get; set; } = "valid";
}

[Table("building_contacts", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class BuildingContact : Entity
{
    public Guid BuildingId { get; set; }
    public string RoleLabel { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Availability { get; set; }
}

[Table("user_building_roles", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class UserBuildingRole : Entity
{
    public Guid UserId { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid RoleId { get; set; }
}

[Table("user_invites", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class UserInvite : Entity
{
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public Guid RoleId { get; set; }
    public Guid? BuildingId { get; set; }
    public string TokenHash { get; set; } = string.Empty;
    public string Status { get; set; } = "pending";
    public DateTime ExpiresAt { get; set; }
    public DateTime? AcceptedAt { get; set; }
    public Guid? InvitedBy { get; set; }
}

[Table("auth_sessions", EntityTraits.OrgScoped | EntityTraits.CreatedOnly)]
public sealed class AuthSession : Entity
{
    public Guid UserId { get; set; }
    public string RefreshHash { get; set; } = string.Empty;
    public string? Device { get; set; }
    public string? Ip { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    public DateTime? LastUsedAt { get; set; }
}

[Table("qr_login_requests", EntityTraits.OrgScoped | EntityTraits.CreatedOnly)]
public sealed class QrLoginRequest : Entity
{
    public string Code { get; set; } = string.Empty;
    public string Status { get; set; } = "waiting";
    public Guid? ApprovedUserId { get; set; }
    public DateTime ExpiresAt { get; set; }
}

[Table("password_resets", EntityTraits.OrgScoped | EntityTraits.CreatedOnly)]
public sealed class PasswordReset : Entity
{
    public Guid UserId { get; set; }
    public string TokenHash { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public DateTime? UsedAt { get; set; }
}

[Table("audit_logs", EntityTraits.OrgScoped)]
public sealed class AuditLog : Entity
{
    public Guid? UserId { get; set; }
    public string Module { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public Guid? EntityId { get; set; }
    public string Summary { get; set; } = string.Empty;
    public string? BeforeJson { get; set; }
    public string? AfterJson { get; set; }
    public string? Ip { get; set; }
    public DateTime OccurredAt { get; set; }
}

[Table("approval_rules", EntityTraits.OrgScoped | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class ApprovalRule : Entity
{
    public string RuleType { get; set; } = string.Empty;
    public decimal ThresholdValue { get; set; }
    public Guid? ApproverRoleId { get; set; }
    public bool Enabled { get; set; }
    public Guid? BuildingId { get; set; }
}

[Table("approval_requests", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class ApprovalRequest : Entity
{
    public Guid? RuleId { get; set; }
    public string EntityType { get; set; } = string.Empty;
    public Guid EntityId { get; set; }
    public Guid RequestedBy { get; set; }
    public decimal? Amount { get; set; }
    public string Status { get; set; } = "pending";
    public Guid? DecidedBy { get; set; }
    public DateTime? DecidedAt { get; set; }
    public string? DecisionNote { get; set; }
}

[Table("record_archive", EntityTraits.OrgScoped)]
public sealed class RecordArchive : Entity
{
    public string EntityType { get; set; } = string.Empty;
    public Guid EntityId { get; set; }
    public string State { get; set; } = "archived";
    public string? Reason { get; set; }
    public Guid ByUser { get; set; }
    public DateTime At { get; set; }
    public DateTime? PurgeAfter { get; set; }
}
