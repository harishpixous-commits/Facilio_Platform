using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Facilio.API.Hubs;

/// <summary>
/// Real-time notification hub. Authenticated users join their organisation's
/// group on connect so broadcasts reach every session of the same org.
/// The client receives: "Notification" (new item), "BadgeCount" (unread total),
/// "DashboardRefresh" (a background job changed data the dashboard shows).
/// </summary>
[Authorize]
public sealed class NotificationHub : Hub
{
    public override async Task OnConnectedAsync()
    {
        var orgId = Context.User?.FindFirst("org")?.Value;
        var userId = Context.User?.FindFirst("sub")?.Value;
        if (orgId is not null) await Groups.AddToGroupAsync(Context.ConnectionId, $"org:{orgId}");
        if (userId is not null) await Groups.AddToGroupAsync(Context.ConnectionId, $"user:{userId}");
        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var orgId = Context.User?.FindFirst("org")?.Value;
        var userId = Context.User?.FindFirst("sub")?.Value;
        if (orgId is not null) await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"org:{orgId}");
        if (userId is not null) await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"user:{userId}");
        await base.OnDisconnectedAsync(exception);
    }
}
