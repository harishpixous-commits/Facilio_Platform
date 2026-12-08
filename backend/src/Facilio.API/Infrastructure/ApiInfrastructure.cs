using System.Diagnostics;
using System.Security.Claims;
using Facilio.DAL;
using Facilio.Model.Common;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Facilio.API.Infrastructure;

/// <summary>
/// Declares the permission keys an endpoint needs. The matrix lives in the
/// database (V008), so the Owner can change it without a redeploy.
/// </summary>
[AttributeUsage(AttributeTargets.Method | AttributeTargets.Class, AllowMultiple = false)]
public sealed class RequirePermissionAttribute(params string[] keys) : Attribute
{
    public IReadOnlyList<string> Keys { get; } = keys;
}

/// <summary>Checks <see cref="RequirePermissionAttribute"/> against the caller's roles.</summary>
public sealed class PermissionFilter(AuthRepository auth) : IAsyncAuthorizationFilter
{
    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        var required = context.ActionDescriptor.EndpointMetadata
            .OfType<RequirePermissionAttribute>()
            .SelectMany(a => a.Keys)
            .Distinct()
            .ToArray();
        if (required.Length == 0) return;

        var user = context.HttpContext.User;
        if (user.Identity?.IsAuthenticated != true)
        {
            context.Result = ApiResult.Unauthorized("unauthenticated", "Sign in to continue.");
            return;
        }

        if (!user.TryGetIdentity(out var orgId, out var userId))
        {
            context.Result = ApiResult.Unauthorized("invalid_token", "The access token is missing its org or user claim.");
            return;
        }

        foreach (var key in required)
            if (await auth.HasPermissionAsync(orgId, userId, key, context.HttpContext.RequestAborted))
                return;

        // A switched-off module explains itself instead of looking like a missing role.
        foreach (var key in required)
            if (await auth.IsModuleOffAsync(orgId, key, context.HttpContext.RequestAborted))
            {
                context.Result = ApiResult.Forbidden("This module is switched off for your organisation. An Owner can turn it on in Settings › Organisation.");
                return;
            }

        context.Result = ApiResult.Forbidden(
            $"Missing permission: {string.Join(", ", required)}.");
    }
}

/// <summary>Converts unhandled exceptions into the uniform error payload.</summary>
public sealed class ApiExceptionMiddleware(RequestDelegate next, ILogger<ApiExceptionMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (MySqlConnector.MySqlException ex)
        {
            logger.LogError(ex, "Database error on {Method} {Path}", context.Request.Method,
                context.Request.Path);
            if (context.Response.HasStarted) throw;

            context.Response.Clear();
            context.Response.StatusCode = 503;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsJsonAsync(new ApiError
            {
                Code = "database_unavailable",
                Message = "The database is unavailable. Start MySQL, then retry.",
                TraceId = context.TraceIdentifier
            });
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unhandled error on {Method} {Path}", context.Request.Method, context.Request.Path);
            if (context.Response.HasStarted) throw;

            context.Response.Clear();
            context.Response.StatusCode = 500;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsJsonAsync(new ApiError
            {
                Code = "server_error",
                Message = "Something went wrong. Try again, or contact support with the trace id.",
                TraceId = context.TraceIdentifier
            });
        }
    }
}

/// <summary>Maps <see cref="ServiceResult"/> onto HTTP without leaking internals.</summary>
public static class ApiResult
{
    public static IActionResult From<T>(ServiceResult<T> result, int successStatus = 200) => result.Ok
        ? new ObjectResult(result.Value) { StatusCode = successStatus }
        : Fail(result);

    public static IActionResult From(ServiceResult result) => result.Ok
        ? new OkObjectResult(new { ok = true })
        : Fail(result);

    public static IActionResult From(ServiceResult result, int successStatus) => result.Ok
        ? new ObjectResult(new { ok = true }) { StatusCode = successStatus }
        : Fail(result);

    public static IActionResult Unauthorized(string code, string message) =>
        new ObjectResult(new ApiError { Code = code, Message = message }) { StatusCode = 401 };

    public static IActionResult Forbidden(string message) =>
        new ObjectResult(new ApiError { Code = "forbidden", Message = message }) { StatusCode = 403 };

    private static IActionResult Fail(ServiceResult result) =>
        new ObjectResult(new ApiError
        {
            Code = result.Code ?? "error",
            Message = result.Message ?? "Request failed.",
            FieldErrors = result.FieldErrors,
            TraceId = Activity.Current?.Id
        })
        { StatusCode = result.Status ?? 400 };
}

public static class ClaimsPrincipalExtensions
{
    public static bool TryGetOrgId(this ClaimsPrincipal user, out Guid orgId) =>
        Guid.TryParse(user.FindFirst("org")?.Value, out orgId);

    public static bool TryGetUserId(this ClaimsPrincipal user, out Guid userId)
    {
        var value = user.FindFirst(ClaimTypes.NameIdentifier)?.Value
                    ?? user.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out userId);
    }

    public static bool TryGetIdentity(this ClaimsPrincipal user, out Guid orgId, out Guid userId)
    {
        userId = Guid.Empty;
        return user.TryGetOrgId(out orgId) && user.TryGetUserId(out userId);
    }
}

/// <summary>Rate-limit policies for the anonymous website endpoints.</summary>
public static class SiteRateLimits
{
    public const string Forms = "site-forms";
    public const string Assistant = "site-assistant";

    public static System.Threading.RateLimiting.RateLimitPartition<string> PerClient(HttpContext context, int permits) =>
        System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
            {
                PermitLimit = permits,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            });
}
