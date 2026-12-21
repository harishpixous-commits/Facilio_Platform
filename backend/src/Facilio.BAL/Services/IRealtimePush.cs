namespace Facilio.BAL.Services;

/// <summary>
/// Pushes real-time events to connected clients (SignalR). The API project
/// implements this with IHubContext; the BAL depends only on this interface.
/// </summary>
public interface IRealtimePush
{
    Task NotifyOrgAsync(Guid orgId, string title, string? body, string? entityType, Guid? entityId, CancellationToken ct = default);
    Task NotifyUserAsync(Guid userId, string title, string? body, CancellationToken ct = default);
    Task UpdateBadgeAsync(Guid userId, int unreadCount, CancellationToken ct = default);
    Task DashboardRefreshAsync(Guid orgId, CancellationToken ct = default);
}

/// <summary>No-op implementation used when SignalR is not configured.</summary>
public sealed class NullRealtimePush : IRealtimePush
{
    public Task NotifyOrgAsync(Guid orgId, string title, string? body, string? entityType, Guid? entityId, CancellationToken ct) => Task.CompletedTask;
    public Task NotifyUserAsync(Guid userId, string title, string? body, CancellationToken ct) => Task.CompletedTask;
    public Task UpdateBadgeAsync(Guid userId, int unreadCount, CancellationToken ct) => Task.CompletedTask;
    public Task DashboardRefreshAsync(Guid orgId, CancellationToken ct) => Task.CompletedTask;
}
