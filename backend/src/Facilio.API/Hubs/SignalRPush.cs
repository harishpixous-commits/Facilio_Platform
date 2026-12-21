using Facilio.BAL.Services;
using Microsoft.AspNetCore.SignalR;

namespace Facilio.API.Hubs;

/// <summary>
/// SignalR implementation of <see cref="IRealtimePush"/>. Sends typed messages
/// to organisation and user groups that the hub manages.
/// </summary>
public sealed class SignalRPush(IHubContext<NotificationHub> hub) : IRealtimePush
{
    public Task NotifyOrgAsync(Guid orgId, string title, string? body, string? entityType, Guid? entityId, CancellationToken ct)
        => hub.Clients.Group($"org:{orgId}").SendAsync("Notification", new { title, body, entityType, entityId }, ct);

    public Task NotifyUserAsync(Guid userId, string title, string? body, CancellationToken ct)
        => hub.Clients.Group($"user:{userId}").SendAsync("Notification", new { title, body }, ct);

    public Task UpdateBadgeAsync(Guid userId, int unreadCount, CancellationToken ct)
        => hub.Clients.Group($"user:{userId}").SendAsync("BadgeCount", unreadCount, ct);

    public Task DashboardRefreshAsync(Guid orgId, CancellationToken ct)
        => hub.Clients.Group($"org:{orgId}").SendAsync("DashboardRefresh", ct);
}
