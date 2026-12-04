namespace Facilio.Model.Entities;

public sealed class DemoAccount
{
    public Guid Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string Product { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
}

public sealed class DemoRequest
{
    public Guid Id { get; set; }
    public Guid OrgId { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string Interest { get; set; } = "Full platform";
    public string Note { get; set; } = string.Empty;
    public string Status { get; set; } = "pending";
    public string? AccountEmail { get; set; }
    public DateTime? ScheduledAt { get; set; }
    public string? AccessCodeHash { get; set; }
    public DateTime? AccessExpiresAt { get; set; }
    public DateTime? AccessUsedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class DemoOrder
{
    public Guid Id { get; set; }
    public Guid OrgId { get; set; }
    public string ItemId { get; set; } = string.Empty;
    public string ItemName { get; set; } = string.Empty;
    public string Unit { get; set; } = "per workspace / month";
    public int Seats { get; set; } = 1;
    public decimal UnitPrice { get; set; }
    public decimal Total { get; set; }
    public string ContactName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
    public string PaymentProvider { get; set; } = "test";
    public string? RazorpayOrderId { get; set; }
    public string? PaymentRef { get; set; }
    public string Status { get; set; } = "pending";
    public DateTime CreatedAt { get; set; }
    public DateTime? PaidAt { get; set; }
}

public sealed class DemoPaymentSettings
{
    public Guid OrgId { get; set; }
    public string Provider { get; set; } = "test";
    public string KeyId { get; set; } = string.Empty;
    public string KeySecret { get; set; } = string.Empty;
    public string PaymentLink { get; set; } = string.Empty;
    public string Currency { get; set; } = "INR";
    public int DemoMinutes { get; set; } = 20;
    public string BusinessName { get; set; } = "Facilio by PIXOUS";
    public string SupportEmail { get; set; } = "sales@facilio.dev";
    public string Notes { get; set; } = string.Empty;
    public string? Prices { get; set; } = "{}";
    public DateTime? UpdatedAt { get; set; }
}
