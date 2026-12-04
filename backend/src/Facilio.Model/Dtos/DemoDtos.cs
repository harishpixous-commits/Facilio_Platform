using Facilio.Model.Entities;

namespace Facilio.Model.Dtos;

public sealed class DemoCreateRequest
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string Interest { get; set; } = "Full platform";
    public string Note { get; set; } = string.Empty;
}

public sealed class DemoScheduleRequest
{
    public DateTime ScheduledAt { get; set; }
    public string AccountEmail { get; set; } = string.Empty;
}

public sealed class DemoStatusRequest
{
    public string Status { get; set; } = string.Empty;
}

public sealed class DemoRedeemRequest
{
    public string Code { get; set; } = string.Empty;
}

public sealed class DemoOrderCreateRequest
{
    public string ItemId { get; set; } = string.Empty;
    public string ItemName { get; set; } = string.Empty;
    public string Unit { get; set; } = "per workspace / month";
    public decimal UnitPrice { get; set; }
    public int Seats { get; set; } = 1;
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
}

public sealed record DemoScheduledResponse(DemoRequest Request, string Code);

public sealed record RazorpayIntent(string RazorpayOrderId, string KeyId, decimal Amount, string Currency);

public sealed class RazorpayVerifyRequest
{
    public string RazorpayOrderId { get; set; } = string.Empty;
    public string RazorpayPaymentId { get; set; } = string.Empty;
    public string RazorpaySignature { get; set; } = string.Empty;
}

public sealed record DemoAccessResponse(DemoRequest Request, DemoAccount Account);

public class DemoSettingsDto
{
    public string Provider { get; set; } = "test";
    public string KeyId { get; set; } = string.Empty;
    public string PaymentLink { get; set; } = string.Empty;
    public string Currency { get; set; } = "INR";
    public int DemoMinutes { get; set; } = 20;
    public string BusinessName { get; set; } = "Facilio by PIXOUS";
    public string SupportEmail { get; set; } = "sales@facilio.dev";
    public string Notes { get; set; } = string.Empty;
    public Dictionary<string, decimal> Prices { get; set; } = new();
}

public sealed class DemoSettingsSaveRequest : DemoSettingsDto
{
    public string KeySecret { get; set; } = string.Empty;
}
