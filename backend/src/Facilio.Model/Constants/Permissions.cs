namespace Facilio.Model.Constants;

/// <summary>
/// Permission keys seeded by V008 (module.action). Endpoints reference these
/// with [RequirePermission(...)]; the matrix itself lives in the database so
/// the Owner can change it without a redeploy.
/// </summary>
public static class Permissions
{
    public const string DashboardView = "dashboard.view";
    public const string DashboardEdit = "dashboard.edit";
    public const string DashboardExport = "dashboard.export";

    public const string LeadsView = "leads.view";
    public const string LeadsCreate = "leads.create";
    public const string LeadsEdit = "leads.edit";
    public const string LeadsDelete = "leads.delete";
    public const string LeadsExport = "leads.export";
    public const string LeadImportView = "lead_import.view";
    public const string LeadImportCreate = "lead_import.create";

    public const string BuildingsView = "buildings.view";
    public const string BuildingsCreate = "buildings.create";
    public const string BuildingsEdit = "buildings.edit";
    public const string BuildingsDelete = "buildings.delete";
    public const string BuildingsExport = "buildings.export";

    public const string SpacesView = "spaces.view";
    public const string SpacesCreate = "spaces.create";
    public const string SpacesEdit = "spaces.edit";
    public const string SpacesDelete = "spaces.delete";
    public const string SpacesExport = "spaces.export";

    public const string AllocationsView = "allocations.view";
    public const string AllocationsCreate = "allocations.create";
    public const string AllocationsEdit = "allocations.edit";
    public const string AllocationsApprove = "allocations.approve";

    public const string ParkingView = "parking.view";
    public const string ParkingCreate = "parking.create";
    public const string ParkingEdit = "parking.edit";
    public const string ParkingApprove = "parking.approve";
    public const string ParkingDelete = "parking.delete";

    public const string CompaniesView = "companies.view";
    public const string CompaniesCreate = "companies.create";
    public const string CompaniesEdit = "companies.edit";
    public const string CompaniesDelete = "companies.delete";
    public const string CompaniesExport = "companies.export";

    public const string AssetsView = "assets.view";
    public const string AssetsCreate = "assets.create";
    public const string AssetsEdit = "assets.edit";
    public const string AssetsDelete = "assets.delete";
    public const string AssetsExport = "assets.export";

    public const string MaintenanceView = "maintenance.view";
    public const string MaintenanceCreate = "maintenance.create";
    public const string MaintenanceEdit = "maintenance.edit";
    public const string MaintenanceApprove = "maintenance.approve";
    public const string MaintenanceDelete = "maintenance.delete";
    public const string MaintenanceExport = "maintenance.export";

    public const string QuotationsView = "quotations.view";
    public const string QuotationsCreate = "quotations.create";
    public const string QuotationsEdit = "quotations.edit";
    public const string QuotationsDelete = "quotations.delete";
    public const string QuotationsApprove = "quotations.approve";
    public const string QuotationsExport = "quotations.export";

    public const string BillingView = "billing.view";
    public const string BillingCreate = "billing.create";
    public const string BillingEdit = "billing.edit";
    public const string BillingApprove = "billing.approve";
    public const string BillingExport = "billing.export";
    public const string BillingDelete = "billing.delete";

    public const string PaymentsView = "payments.view";
    public const string PaymentsCreate = "payments.create";
    public const string PaymentsEdit = "payments.edit";
    public const string PaymentsApprove = "payments.approve";
    public const string PaymentsExport = "payments.export";

    public const string ReportsView = "reports.view";
    public const string ReportsExport = "reports.export";
    public const string ReportsCreate = "reports.create";

    public const string NotificationsView = "notifications.view";
    public const string NotificationsEdit = "notifications.edit";
    public const string NotificationsCreate = "notifications.create";

    public const string AiView = "ai.view";
    public const string AiCreate = "ai.create";

    public const string SettingsBuildingView = "settings_building.view";
    public const string SettingsBuildingEdit = "settings_building.edit";
    public const string SettingsUsersView = "settings_users.view";
    public const string SettingsUsersCreate = "settings_users.create";
    public const string SettingsUsersEdit = "settings_users.edit";
    public const string SettingsRolesView = "settings_roles.view";
    public const string SettingsRolesEdit = "settings_roles.edit";
    public const string SettingsRolesCreate = "settings_roles.create";
    public const string SettingsRolesDelete = "settings_roles.delete";
    public const string SettingsApprovalView = "settings_approval.view";
    public const string SettingsApprovalEdit = "settings_approval.edit";
    public const string SettingsChannelsView = "settings_channels.view";
    public const string SettingsChannelsEdit = "settings_channels.edit";
    public const string SettingsSpacesView = "settings_spaces.view";
    public const string SettingsSpacesEdit = "settings_spaces.edit";
    public const string SettingsBillingView = "settings_billing.view";
    public const string SettingsBillingEdit = "settings_billing.edit";
    public const string SettingsAuditView = "settings_audit.view";
    public const string SettingsAuditExport = "settings_audit.export";
    // Added by V014: the public website (Settings > Site content).
    public const string SettingsSiteView = "settings_site.view";
    public const string SettingsSiteEdit = "settings_site.edit";
    public const string SettingsSiteExport = "settings_site.export";
    // Added by V015: Settings > Maintenance setup (teams, SLA policies).
    public const string SettingsCmmsView = "settings_cmms.view";
    public const string SettingsCmmsEdit = "settings_cmms.edit";
    // Added by V016: Settings > Background jobs.
    public const string SettingsJobsView = "settings_jobs.view";
    public const string SettingsJobsEdit = "settings_jobs.edit";
    // Added by V018: inventory and purchasing.
    public const string InventoryView = "inventory.view";
    public const string InventoryCreate = "inventory.create";
    public const string InventoryEdit = "inventory.edit";
    public const string InventoryApprove = "inventory.approve";
    public const string InventoryDelete = "inventory.delete";
    public const string InventoryExport = "inventory.export";
    // Added by V053: Settings › Organisation (modules, numbering, branding).
    public const string SettingsOrgView = "settings_org.view";
    public const string SettingsOrgEdit = "settings_org.edit";
    // Added by V051: visitors and space booking (milestone J).
    public const string VisitorsView = "visitors.view";
    public const string VisitorsCreate = "visitors.create";
    public const string VisitorsEdit = "visitors.edit";
    public const string VisitorsExport = "visitors.export";
    public const string BookingsView = "bookings.view";
    public const string BookingsCreate = "bookings.create";
    public const string BookingsEdit = "bookings.edit";
    public const string ArchiveView = "archive.view";
    public const string ArchiveEdit = "archive.edit";
    public const string ArchiveDelete = "archive.delete";
}

public static class Statuses
{
    public static readonly string[] Space = ["available", "occupied", "reserved", "maintenance", "blocked"];
    public static readonly string[] LeadStage = ["new", "contacted", "qualified", "requirement_received",
        "quotation_sent", "negotiation", "won", "lost"];
    public static readonly string[] Quotation = ["requested", "draft", "sent", "viewed", "negotiation", "ready",
        "accepted", "rejected", "expired"];
    public static readonly string[] Lease = ["draft", "active", "expiring", "expired", "terminated"];
    public static readonly string[] Invoice = ["draft", "sent", "due", "overdue", "partially_paid", "paid", "cancelled"];
    public static readonly string[] Payment = ["paid", "pending", "partial", "overdue", "failed"];
    public static readonly string[] Maintenance = ["open", "scheduled", "assigned", "in_progress", "on_hold", "overdue", "awaiting_approval",
        "completed", "verified", "under_amc", "cancelled"];
    public static readonly string[] Asset = ["active", "maintenance", "pending", "inactive"];
    public static readonly string[] ApprovalRequest = ["pending", "approved", "rejected", "cancelled"];
}

/// <summary>Business rules referenced by services, from SRS document 01.</summary>
public static class BusinessRules
{
    /// <summary>BR-01: an occupied space cannot be allocated twice.</summary>
    public const string SpaceOverlap = "BR-01";
    /// <summary>BR-02: payments keep invoice amount_paid and balance_due in step.</summary>
    public const string InvoiceBalance = "BR-02";
    /// <summary>BR-09: at least one active Owner must exist.</summary>
    public const string LastOwnerProtected = "BR-09";
    /// <summary>Lease renewal alerts at 90 and 30 days.</summary>
    public static readonly int[] RenewalAlertDays = [90, 30];
    /// <summary>Trash is purged after this many days.</summary>
    public const int TrashRetentionDays = 90;

    public const int MaxLoginAttempts = 5;
    public const int LockoutMinutes = 15;
    public const int AccessTokenMinutes = 15;
    public const int RefreshTokenDays = 14;
    public const int RefreshTokenDaysNoRemember = 7;
}
