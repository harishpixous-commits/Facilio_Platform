using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

[ApiController]
[Route("api/v1/auth")]
public sealed class AuthController(AuthService auth) : ControllerBase
{
    private string? Ip => HttpContext.Connection.RemoteIpAddress?.ToString();

    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken ct)
        => ApiResult.From(await auth.LoginAsync(request, Ip, ct));

    [AllowAnonymous]
    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh([FromBody] RefreshRequest request, CancellationToken ct)
        => ApiResult.From(await auth.RefreshAsync(request.RefreshToken, Ip, ct));

    [AllowAnonymous]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout([FromBody] RefreshRequest request, CancellationToken ct)
    {
        await auth.LogoutAsync(request.RefreshToken, ct);
        return NoContent();
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me(CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId))
            return ApiResult.Unauthorized("invalid_token", "The access token is missing its org or user claim.");
        return ApiResult.From(await auth.MeAsync(orgId, userId, ct));
    }
}
