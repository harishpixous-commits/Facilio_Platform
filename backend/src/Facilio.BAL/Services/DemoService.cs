using System.Security.Cryptography;
using System.Text.Json;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;
using Facilio.Utils.Security;
using Microsoft.Extensions.Logging;

namespace Facilio.BAL.Services;

public sealed class DemoService(DemoRepository repo, ILogger<DemoService> logger)
{
    public static readonly Guid DemoOrgId = Guid.Parse("11111111-1111-4111-8111-111111111111");

    private static readonly HashSet<string> Providers =
        new(StringComparer.OrdinalIgnoreCase) { "razorpay", "payment-link", "manual", "test" };

    private static readonly HashSet<string> RequestStatuses =
        new(StringComparer.OrdinalIgnoreCase) { "pending", "scheduled", "completed", "cancelled" };

    private static readonly HashSet<string> OrderStatuses =
        new(StringComparer.OrdinalIgnoreCase) { "pending", "paid", "cancelled" };

    public async Task<ServiceResult<DemoRequest>> CreateRequestAsync(DemoCreateRequest input,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(input.FirstName) || string.IsNullOrWhiteSpace(input.LastName))
            return ServiceResult<DemoRequest>.Fail("invalid_name", "First and last name are required.", 400,
                new Dictionary<string, string> { ["firstName"] = "First name is required." });
        if (string.IsNullOrWhiteSpace(input.Email) || !input.Email.Contains('@'))
            return ServiceResult<DemoRequest>.Fail("invalid_email", "Enter a valid work email.", 400,
                new Dictionary<string, string> { ["email"] = "Enter a valid work email." });
        if (string.IsNullOrWhiteSpace(input.Company))
            return ServiceResult<DemoRequest>.Fail("invalid_company", "Company is required.", 400);

        var request = new DemoRequest
        {
            Id = Guid.NewGuid(),
            OrgId = DemoOrgId,
            FirstName = input.FirstName.Trim(),
            LastName = input.LastName.Trim(),
            Email = input.Email.Trim(),
            Phone = input.Phone.Trim(),
            Company = input.Company.Trim(),
            Source = input.Source.Trim(),
            Interest = string.IsNullOrWhiteSpace(input.Interest) ? "Full platform" : input.Interest.Trim(),
            Note = input.Note.Trim(),
            Status = "pending",
            CreatedAt = DateTime.UtcNow
        };
        await repo.InsertRequestAsync(request, ct);
        logger.LogInformation("Demo requested by {Email} for {Company}", request.Email, request.Company);
        return ServiceResult<DemoRequest>.Success(request);
    }

    public Task<IReadOnlyList<DemoRequest>> ListRequestsAsync(CancellationToken ct = default) =>
        repo.RequestsAsync(DemoOrgId, ct);

    public async Task<ServiceResult<DemoScheduledResponse>> ScheduleAsync(Guid id,
        DemoScheduleRequest input, CancellationToken ct = default)
    {
        var request = await repo.RequestAsync(DemoOrgId, id, ct);
        if (request is null)
            return ServiceResult<DemoScheduledResponse>.Fail("not_found", "Demo request not found.", 404);

        var account = await repo.AccountAsync(input.AccountEmail.Trim(), ct);
        if (account is null)
            return ServiceResult<DemoScheduledResponse>.Fail("invalid_account",
                "Choose one of the five demo accounts.", 400);

        if (input.ScheduledAt == default)
            return ServiceResult<DemoScheduledResponse>.Fail("invalid_schedule", "Pick a date and time.", 400);

        var code = NewCode();
        var expires = DateTime.UtcNow.AddHours(48);
        await repo.ScheduleAsync(request.OrgId, request.Id, account.Email, input.ScheduledAt,
            TokenHelper.Hash(code), expires, ct);

        request.Status = "scheduled";
        request.AccountEmail = account.Email;
        request.ScheduledAt = input.ScheduledAt;
        request.AccessExpiresAt = expires;
        request.AccessUsedAt = null;
        request.AccessCodeHash = TokenHelper.Hash(code);

        return ServiceResult<DemoScheduledResponse>.Success(new DemoScheduledResponse(request, code));
    }

    public async Task<ServiceResult<DemoScheduledResponse>> ReissueAsync(Guid id,
        CancellationToken ct = default)
    {
        var request = await repo.RequestAsync(DemoOrgId, id, ct);
        if (request is null)
            return ServiceResult<DemoScheduledResponse>.Fail("not_found", "Demo request not found.", 404);

        var code = NewCode();
        var expires = DateTime.UtcNow.AddHours(48);
        await repo.ReissueAsync(request.OrgId, request.Id, TokenHelper.Hash(code), expires, ct);

        request.Status = "scheduled";
        request.AccessExpiresAt = expires;
        request.AccessUsedAt = null;
        return ServiceResult<DemoScheduledResponse>.Success(new DemoScheduledResponse(request, code));
    }

    public async Task<ServiceResult> SetRequestStatusAsync(Guid id, string status,
        CancellationToken ct = default)
    {
        if (!RequestStatuses.Contains(status))
            return ServiceResult.Fail("invalid_status", "Use pending, scheduled, completed or cancelled.", 400);

        var request = await repo.RequestAsync(DemoOrgId, id, ct);
        if (request is null) return ServiceResult.Fail("not_found", "Demo request not found.", 404);

        await repo.SetRequestStatusAsync(request.OrgId, request.Id, status.ToLowerInvariant(), ct);
        return ServiceResult.Success();
    }

    public async Task<ServiceResult<DemoAccessResponse>> RedeemAsync(string rawCode,
        CancellationToken ct = default)
    {
        var code = (rawCode ?? string.Empty).Trim().ToUpperInvariant();
        if (code.Length < 4)
            return ServiceResult<DemoAccessResponse>.Fail("invalid_code", "Enter the one-time demo code.", 400);

        var request = await repo.RequestByCodeHashAsync(TokenHelper.Hash(code), ct);
        if (request is null)
            return ServiceResult<DemoAccessResponse>.Fail("invalid_code",
                "That code is not recognised. Check the email our team sent.", 404);

        if (request.AccessUsedAt is not null)
            return ServiceResult<DemoAccessResponse>.Fail("code_used",
                "This one-time code has already been used. Ask the account manager to reissue it.", 409);

        if (request.Status == "cancelled")
            return ServiceResult<DemoAccessResponse>.Fail("cancelled",
                "This demo was cancelled. Book a new demo for a fresh code.", 409);

        if (request.AccessExpiresAt is { } expires && expires <= DateTime.UtcNow)
            return ServiceResult<DemoAccessResponse>.Fail("code_expired",
                "This demo code has expired. Ask the account manager to reissue it.", 410);

        if (string.IsNullOrWhiteSpace(request.AccountEmail))
            return ServiceResult<DemoAccessResponse>.Fail("no_account",
                "No demo account is assigned yet. The account manager will confirm shortly.", 409);

        var account = await repo.AccountAsync(request.AccountEmail, ct);
        if (account is null)
            return ServiceResult<DemoAccessResponse>.Fail("no_account",
                "The assigned demo account is unavailable. Ask the account manager to reassign it.", 409);

        return ServiceResult<DemoAccessResponse>.Success(new DemoAccessResponse(request, account));
    }

    public async Task<ServiceResult> ConsumeAsync(Guid id, CancellationToken ct = default)
    {
        var affected = await repo.ConsumeAccessAsync(id, ct);
        return affected > 0
            ? ServiceResult.Success()
            : ServiceResult.Fail("code_used", "This one-time code has already been used.", 409);
    }

    public async Task<ServiceResult<DemoOrder>> CreateOrderAsync(DemoOrderCreateRequest input,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(input.ItemId) || string.IsNullOrWhiteSpace(input.ItemName))
            return ServiceResult<DemoOrder>.Fail("invalid_item", "Choose a product or a plan.", 400);
        if (string.IsNullOrWhiteSpace(input.Name))
            return ServiceResult<DemoOrder>.Fail("invalid_name", "Full name is required.", 400);
        if (string.IsNullOrWhiteSpace(input.Email) || !input.Email.Contains('@'))
            return ServiceResult<DemoOrder>.Fail("invalid_email", "Enter a valid work email.", 400);
        if (string.IsNullOrWhiteSpace(input.Company))
            return ServiceResult<DemoOrder>.Fail("invalid_company", "Company is required.", 400);

        var settings = await GetSettingsEntityAsync(ct);
        var prices = ParsePrices(settings.Prices);
        var unitPrice = prices.TryGetValue(input.ItemId, out var configured) && configured > 0
            ? configured
            : Math.Max(0, input.UnitPrice);
        if (unitPrice <= 0)
            return ServiceResult<DemoOrder>.Fail("invalid_price", "This item has no price yet. Ask the admin to set it.", 400);

        var seats = Math.Max(1, input.Seats);
        var order = new DemoOrder
        {
            Id = Guid.NewGuid(),
            OrgId = DemoOrgId,
            ItemId = input.ItemId.Trim(),
            ItemName = input.ItemName.Trim(),
            Unit = string.IsNullOrWhiteSpace(input.Unit) ? "per workspace / month" : input.Unit.Trim(),
            Seats = seats,
            UnitPrice = unitPrice,
            Total = unitPrice * seats,
            ContactName = input.Name.Trim(),
            Email = input.Email.Trim(),
            Company = input.Company.Trim(),
            PaymentProvider = settings.Provider,
            Status = "pending",
            CreatedAt = DateTime.UtcNow
        };
        await repo.InsertOrderAsync(order, ct);
        return ServiceResult<DemoOrder>.Success(order);
    }

    public Task<IReadOnlyList<DemoOrder>> ListOrdersAsync(CancellationToken ct = default) =>
        repo.OrdersAsync(DemoOrgId, ct);

    public async Task<ServiceResult<DemoOrder>> GetOrderAsync(Guid id, CancellationToken ct = default)
    {
        var order = await repo.OrderByAnyIdAsync(id, ct);
        return order is null
            ? ServiceResult<DemoOrder>.Fail("not_found", "Order not found.", 404)
            : ServiceResult<DemoOrder>.Success(order);
    }

    public async Task<ServiceResult<DemoOrder>> SetOrderStatusAsync(Guid id, string status,
        string? reference = null, CancellationToken ct = default)
    {
        if (!OrderStatuses.Contains(status))
            return ServiceResult<DemoOrder>.Fail("invalid_status", "Use pending, paid or cancelled.", 400);

        var order = await repo.OrderByAnyIdAsync(id, ct);
        if (order is null) return ServiceResult<DemoOrder>.Fail("not_found", "Order not found.", 404);

        await repo.SetOrderStatusAsync(order.OrgId, order.Id, status.ToLowerInvariant(), ct);
        order.Status = status.ToLowerInvariant();
        if (order.Status == "paid")
        {
            order.PaidAt = DateTime.UtcNow;
            order.PaymentRef = reference ?? order.PaymentRef;
        }
        return ServiceResult<DemoOrder>.Success(order);
    }

    public async Task<ServiceResult<DemoSettingsDto>> SaveSettingsAsync(DemoSettingsSaveRequest input,
        CancellationToken ct = default)
    {
        if (!Providers.Contains(input.Provider))
            return ServiceResult<DemoSettingsDto>.Fail("invalid_provider",
                "Use razorpay, payment-link, manual or test.", 400);
        if (input.Provider.Equals("razorpay", StringComparison.OrdinalIgnoreCase) && string.IsNullOrWhiteSpace(input.KeyId))
            return ServiceResult<DemoSettingsDto>.Fail("missing_key", "Paste the Razorpay key ID.", 400);
        if (input.Provider.Equals("payment-link", StringComparison.OrdinalIgnoreCase) && string.IsNullOrWhiteSpace(input.PaymentLink))
            return ServiceResult<DemoSettingsDto>.Fail("missing_link", "Paste the hosted payment link.", 400);

        var existing = await GetSettingsEntityAsync(ct);
        var settings = new DemoPaymentSettings
        {
            OrgId = DemoOrgId,
            Provider = input.Provider.ToLowerInvariant(),
            KeyId = input.KeyId.Trim(),
            KeySecret = string.IsNullOrWhiteSpace(input.KeySecret) ? existing.KeySecret : input.KeySecret.Trim(),
            PaymentLink = input.PaymentLink.Trim(),
            Currency = string.IsNullOrWhiteSpace(input.Currency) ? "INR" : input.Currency.Trim().ToUpperInvariant(),
            DemoMinutes = Math.Max(1, Math.Min(240, input.DemoMinutes)),
            BusinessName = string.IsNullOrWhiteSpace(input.BusinessName) ? "Facilio by PIXOUS" : input.BusinessName.Trim(),
            SupportEmail = input.SupportEmail.Trim(),
            Notes = input.Notes.Trim(),
            Prices = JsonSerializer.Serialize(input.Prices ?? new Dictionary<string, decimal>()),
            UpdatedAt = DateTime.UtcNow
        };
        await repo.SaveSettingsAsync(settings, ct);
        return ServiceResult<DemoSettingsDto>.Success(Map(settings));
    }

    public async Task<DemoSettingsDto> PublicSettingsAsync(CancellationToken ct = default) =>
        Map(await GetSettingsEntityAsync(ct));

    private async Task<DemoPaymentSettings> GetSettingsEntityAsync(CancellationToken ct) =>
        await repo.SettingsAsync(DemoOrgId, ct) ?? new DemoPaymentSettings
        {
            OrgId = DemoOrgId,
            Prices = "{}"
        };

    private static DemoSettingsDto Map(DemoPaymentSettings settings) => new()
    {
        Provider = settings.Provider,
        KeyId = settings.KeyId,
        PaymentLink = settings.PaymentLink,
        Currency = settings.Currency,
        DemoMinutes = settings.DemoMinutes,
        BusinessName = settings.BusinessName,
        SupportEmail = settings.SupportEmail,
        Notes = settings.Notes,
        Prices = ParsePrices(settings.Prices)
    };

    private static Dictionary<string, decimal> ParsePrices(string? json)
    {
        try
        {
            return JsonSerializer.Deserialize<Dictionary<string, decimal>>(json ?? "{}")
                   ?? new Dictionary<string, decimal>();
        }
        catch
        {
            return new Dictionary<string, decimal>();
        }
    }

    private static string NewCode() =>
        "FAC-" + Convert.ToHexString(RandomNumberGenerator.GetBytes(3));
}
