namespace Api.Realtime;

/// <summary>
/// Centralized SignalR channel naming for consistency across hubs, controllers, and services.
/// </summary>
public static class ChannelNames
{
    public static string WidgetBoard(string boardId) => $"widgets-{boardId}";

    public static string WidgetInstance(string boardId, string widgetId)
        => $"widgets-{boardId}-widget-{widgetId}";
}
