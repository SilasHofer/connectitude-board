using Microsoft.AspNetCore.SignalR;
using Api.Hubs;
using Api.Realtime;

namespace Api.Extensions;

/// <summary>
/// Extension methods for notifying widget updates via SignalR.
/// Use in any controller after data changes to broadcast updates to connected dashboards.
/// </summary>
public static class WidgetUpdateExtensions
{
    /// <summary>
    /// Notify all dashboards viewing this board that a widget has been updated.
    /// </summary>
    public static async Task NotifyWidgetUpdated(
        this IHubContext<RemoteControlHub> hubContext,
        string boardId,
        string widgetType,
        string nodeId,
        object data,
        string? widgetId = null)
    {
        if (string.IsNullOrEmpty(boardId)) return;

        var update = new WidgetUpdateMessage
        {
            WidgetType = widgetType,
            NodeId = nodeId,
            WidgetId = widgetId,
            Data = data,
            Timestamp = DateTime.UtcNow
        };

        if (!string.IsNullOrEmpty(widgetId))
        {
            await hubContext.Clients
                .Group(ChannelNames.WidgetInstance(boardId, widgetId))
                .SendAsync("WidgetUpdated", update);
            return;
        }

        await hubContext.Clients
            .Group(ChannelNames.WidgetBoard(boardId))
            .SendAsync("WidgetUpdated", update);
    }

    /// <summary>
    /// Notify all dashboards viewing a layout that its structure has changed.
    /// Broadcast to the board-scoped channel so all subscribers receive the update.
    /// </summary>
    public static async Task NotifyLayoutUpdated(
        this IHubContext<RemoteControlHub> hubContext,
        string layoutName,
        object layoutDto)
    {
        if (string.IsNullOrEmpty(layoutName)) return;

        await hubContext.Clients
            .Group(ChannelNames.WidgetBoard(layoutName))
            .SendAsync("LayoutUpdated", layoutDto);
    }

    /// <summary>Notify multiple widgets at once (batch update).</summary>
    public static async Task NotifyMultipleWidgetsUpdated(
        this IHubContext<RemoteControlHub> hubContext,
        string boardId,
        Dictionary<(string widgetType, string nodeId), object> updates)
    {
        if (string.IsNullOrEmpty(boardId)) return;

        var batch = new
        {
            Updates = updates.ToDictionary(
                kvp => $"{kvp.Key.widgetType}:{kvp.Key.nodeId}",
                kvp => kvp.Value
            ),
            Timestamp = DateTime.UtcNow
        };

        await hubContext.Clients
            .Group(ChannelNames.WidgetBoard(boardId))
            .SendAsync("WidgetsUpdated", batch);
    }
}

/// <summary>
/// Message structure for widget updates sent to clients.
/// </summary>
public class WidgetUpdateMessage
{
    public string WidgetType { get; set; } = null!;
    public string NodeId { get; set; } = null!;
    public string? WidgetId { get; set; }
    public object Data { get; set; } = null!;
    public DateTime Timestamp { get; set; }
}
