using Microsoft.AspNetCore.SignalR;
using Api.Services;
using Api.Models;
using Api.Realtime;

namespace Api.Hubs;

/// <summary>
/// SignalR hub that relays commands between a mobile controller and a board display,
/// and broadcasts widget data updates to dashboards.
///
/// Remote Control Flow:
///   1. Board calls JoinAsBoard(sessionId)   → joins the session group
///   2. Mobile calls JoinAsController(sessionId) → joins the session group, board is notified
///   3. Board sends state via SendBoardState  → forwarded to controller
///   4. Controller sends commands via SendCommand → forwarded to board
///
/// Realtime Updates Flow:
///   1. Client calls JoinScopedUpdates(scope, boardId, widgetId?) or SubscribeChannel(channel)
///   2. Backend detects data change and broadcasts via NotifyWidgetUpdated
///   3. All subscribed clients receive updates instantly
/// </summary>
public class RemoteControlHub : Hub
{
    private readonly RemoteControlSessionService _sessions;

    public RemoteControlHub(RemoteControlSessionService sessions)
    {
        _sessions = sessions;
    }

    private string SessionGroupName(string sessionId) => $"rc-{sessionId}";

    private static string ResolveScopedChannel(string scope, string boardId, string? widgetId)
    {
        if (string.IsNullOrWhiteSpace(scope))
            throw new HubException("Scope is required.");

        if (string.IsNullOrWhiteSpace(boardId))
            throw new HubException("boardId is required.");

        var normalized = scope.Trim().ToLowerInvariant();
        return normalized switch
        {
            "board" or "widget-board" => ChannelNames.WidgetBoard(boardId),
            "widget" or "widget-instance" => !string.IsNullOrWhiteSpace(widgetId)
                ? ChannelNames.WidgetInstance(boardId, widgetId)
                : throw new HubException("widgetId is required for scope 'widget'."),
            _ => throw new HubException($"Unsupported scope '{scope}'.")
        };
    }

    /// <summary>
    /// Generic group subscription API so new widgets do not require new hub methods.
    /// </summary>
    public async Task SubscribeChannel(string channel)
    {
        if (string.IsNullOrWhiteSpace(channel))
        {
            await Clients.Caller.SendAsync("Error", "Channel is required.");
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, channel);
        await Clients.Caller.SendAsync("ChannelSubscribed", new { channel });
    }

    /// <summary>
    /// Generic group unsubscription API so new widgets do not require new hub methods.
    /// </summary>
    public async Task UnsubscribeChannel(string channel)
    {
        if (string.IsNullOrWhiteSpace(channel))
        {
            return;
        }

        await Groups.RemoveFromGroupAsync(Context.ConnectionId, channel);
        await Clients.Caller.SendAsync("ChannelUnsubscribed", new { channel });
    }

    /// <summary>
    /// Generic scoped subscription API for board- and widget-level channels.
    /// Supported scopes: board, widget.
    /// </summary>
    public async Task JoinScopedUpdates(string scope, string boardId, string? widgetId = null)
    {
        var channel = ResolveScopedChannel(scope, boardId, widgetId);
        await SubscribeChannel(channel);
        await Clients.Caller.SendAsync("ScopedUpdatesSubscribed", new { scope, boardId, widgetId, channel });
    }

    /// <summary>
    /// Generic scoped unsubscription API for board- and widget-level channels.
    /// Supported scopes: board, widget.
    /// </summary>
    public async Task LeaveScopedUpdates(string scope, string boardId, string? widgetId = null)
    {
        var channel = ResolveScopedChannel(scope, boardId, widgetId);
        await UnsubscribeChannel(channel);
        await Clients.Caller.SendAsync("ScopedUpdatesUnsubscribed", new { scope, boardId, widgetId, channel });
    }

    /// <summary>Board display joins a session.</summary>
    public async Task JoinAsBoard(string sessionId)
    {
        if (!_sessions.TryJoinAsBoard(sessionId, Context.ConnectionId))
        {
            await Clients.Caller.SendAsync("Error", "Session not found or expired.");
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, SessionGroupName(sessionId));
        await Clients.Caller.SendAsync("Joined", new { role = "board", sessionId });

        var session = _sessions.GetSession(sessionId);
        if (session?.ControllerConnectionId != null)
        {
            await Clients.Caller.SendAsync("ControllerConnected");
        }
    }

    /// <summary>Mobile controller joins a session.</summary>
    public async Task JoinAsController(string sessionId)
    {
        if (!_sessions.TryJoinAsController(sessionId, Context.ConnectionId))
        {
            await Clients.Caller.SendAsync("Error", "Session not found or expired.");
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, SessionGroupName(sessionId));
        await Clients.Caller.SendAsync("Joined", new { role = "controller", sessionId });

        // Notify the board that a controller has connected
        var session = _sessions.GetSession(sessionId);
        if (session?.BoardConnectionId != null)
        {
            await Clients.Client(session.BoardConnectionId)
                .SendAsync("ControllerConnected");
        }
    }

    /// <summary>Board sends its current state to the controller.</summary>
    public async Task SendBoardState(BoardStateUpdate state)
    {
        var session = _sessions.FindByConnection(Context.ConnectionId);
        if (session?.ControllerConnectionId != null)
        {
            await Clients.Client(session.ControllerConnectionId)
                .SendAsync("BoardState", state);
        }
    }

    /// <summary>Controller sends a command to the board.</summary>
    public async Task SendCommand(RemoteCommand command)
    {
        var session = _sessions.FindByConnection(Context.ConnectionId);
        if (session?.BoardConnectionId != null)
        {
            await Clients.Client(session.BoardConnectionId)
                .SendAsync("RemoteCommand", command);
        }
    }

    /// <summary>Board sends an event to the controller (e.g. keyboard focus needed).</summary>
    public async Task SendBoardEvent(string eventType, object? payload = null)
    {
        var session = _sessions.FindByConnection(Context.ConnectionId);
        if (session?.ControllerConnectionId != null)
        {
            await Clients.Client(session.ControllerConnectionId)
                .SendAsync("BoardEvent", new { type = eventType, payload });
        }
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var session = _sessions.FindByConnection(Context.ConnectionId);
        if (session != null)
        {
            var wasBoard = session.BoardConnectionId == Context.ConnectionId;
            var wasController = session.ControllerConnectionId == Context.ConnectionId;

            _sessions.Disconnect(Context.ConnectionId);
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, SessionGroupName(session.SessionId));

            // Notify the other party
            if (wasBoard && session.ControllerConnectionId != null)
            {
                await Clients.Client(session.ControllerConnectionId)
                    .SendAsync("BoardDisconnected");
            }
            else if (wasController && session.BoardConnectionId != null)
            {
                await Clients.Client(session.BoardConnectionId)
                    .SendAsync("ControllerDisconnected");
            }
        }

        await base.OnDisconnectedAsync(exception);
    }
}
