using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

[ApiController]
[Route("api/v1/demo")]
public sealed class DemoController(DemoService demo) : ControllerBase
{
    // ── Public booking and one-time access ──────────────────────────────
    [AllowAnonymous]
    [HttpPost("requests")]
    public async Task<IActionResult> CreateRequest([FromBody] DemoCreateRequest request,
        CancellationToken ct) => ApiResult.From(await demo.CreateRequestAsync(request, ct), 201);

    [AllowAnonymous]
    [HttpPost("access/redeem")]
    public async Task<IActionResult> Redeem([FromBody] DemoRedeemRequest request,
        CancellationToken ct) => ApiResult.From(await demo.RedeemAsync(request.Code, ct));

    [AllowAnonymous]
    [HttpPost("access/{id:guid}/consume")]
    public async Task<IActionResult> Consume(Guid id, CancellationToken ct) =>
        ApiResult.From(await demo.ConsumeAsync(id, ct));

    [AllowAnonymous]
    [HttpGet("config")]
    public async Task<IActionResult> PublicConfig(CancellationToken ct) =>
        Ok(await demo.PublicSettingsAsync(ct));

    [AllowAnonymous]
    [HttpPost("orders")]
    public async Task<IActionResult> CreateOrder([FromBody] DemoOrderCreateRequest request,
        CancellationToken ct) => ApiResult.From(await demo.CreateOrderAsync(request, ct), 201);

    [AllowAnonymous]
    [HttpPost("orders/{id:guid}/razorpay")]
    public async Task<IActionResult> RazorpayOrder(Guid id, CancellationToken ct) =>
        ApiResult.From(await demo.CreateRazorpayIntentAsync(id, ct));

    [AllowAnonymous]
    [HttpPost("orders/{id:guid}/verify")]
    public async Task<IActionResult> VerifyRazorpay(Guid id,
        [FromBody] RazorpayVerifyRequest request, CancellationToken ct) =>
        ApiResult.From(await demo.VerifyRazorpayAsync(id, request, ct));

    [AllowAnonymous]
    [HttpPost("orders/{id:guid}/test-pay")]
    public async Task<IActionResult> TestPay(Guid id, CancellationToken ct) =>
        ApiResult.From(await demo.TestPayAsync(id, ct));

    [AllowAnonymous]
    [HttpGet("orders/{id:guid}")]
    public async Task<IActionResult> PublicOrder(Guid id, CancellationToken ct) =>
        ApiResult.From(await demo.GetOrderAsync(id, ct));

    // ── Admin scheduling, orders and gateway settings ───────────────────
    [Authorize]
    [HttpGet("requests")]
    public async Task<IActionResult> Requests(CancellationToken ct) =>
        Ok(await demo.ListRequestsAsync(ct));

    [Authorize]
    [HttpPost("requests/{id:guid}/schedule")]
    public async Task<IActionResult> Schedule(Guid id, [FromBody] DemoScheduleRequest request,
        CancellationToken ct) => ApiResult.From(await demo.ScheduleAsync(id, request, ct));

    [Authorize]
    [HttpPost("requests/{id:guid}/reissue")]
    public async Task<IActionResult> Reissue(Guid id, CancellationToken ct) =>
        ApiResult.From(await demo.ReissueAsync(id, ct));

    [Authorize]
    [HttpPost("requests/{id:guid}/status")]
    public async Task<IActionResult> RequestStatus(Guid id, [FromBody] DemoStatusRequest request,
        CancellationToken ct) => ApiResult.From(await demo.SetRequestStatusAsync(id, request.Status, ct));

    [Authorize]
    [HttpGet("orders")]
    public async Task<IActionResult> Orders(CancellationToken ct) =>
        Ok(await demo.ListOrdersAsync(ct));

    [Authorize]
    [HttpPost("orders/{id:guid}/status")]
    public async Task<IActionResult> OrderStatus(Guid id, [FromBody] DemoStatusRequest request,
        CancellationToken ct) => ApiResult.From(await demo.SetOrderStatusAsync(id, request.Status, null, ct));

    [Authorize]
    [HttpGet("settings")]
    public async Task<IActionResult> Settings(CancellationToken ct) =>
        Ok(await demo.PublicSettingsAsync(ct));

    [Authorize]
    [HttpPut("settings")]
    public async Task<IActionResult> SaveSettings([FromBody] DemoSettingsSaveRequest request,
        CancellationToken ct) => ApiResult.From(await demo.SaveSettingsAsync(request, ct));
}
