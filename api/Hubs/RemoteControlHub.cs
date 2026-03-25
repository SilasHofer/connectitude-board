using Microsoft.AspNetCore.SignalR;
using Api.Services;
using Api.Models.RemoteControl;

namespace Api.Hubs;

/// <summary>
/// SignalR hub that relays commands between a mobile controller and a board display.
///
/// Flow:
///   1. Board calls JoinAsBoard(sessionId)   → joins the session group
///   2. Mobile calls JoinAsController(sessionId) → joins the session group, board is notified
///   3. Board sends state via SendBoardState  → forwarded to controller
///   4. Controller sends commands via SendCommand → forwarded to board
/// </summary>
public class RemoteControlHub : Hub
{
    private readonly RemoteControlSessionService _sessions;

    public RemoteControlHub(RemoteControlSessionService sessions)
    {
        _sessions = sessions;
    }

    private string GroupName(string sessionId) => $"rc-{sessionId}";

    /// <summary>Board display joins a session.</summary>
    public async Task JoinAsBoard(string sessionId)
    {
        if (!_sessions.TryJoinAsBoard(sessionId, Context.ConnectionId))
        {
            await Clients.Caller.SendAsync("Error", "Session not found or expired.");
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, GroupName(sessionId));
        await Clients.Caller.SendAsync("Joined", new { role = "board", sessionId });
    }

    /// <summary>Mobile controller joins a session.</summary>
    public async Task JoinAsController(string sessionId)
    {
        if (!_sessions.TryJoinAsController(sessionId, Context.ConnectionId))
        {
            await Clients.Caller.SendAsync("Error", "Session not found or expired.");
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, GroupName(sessionId));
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
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, GroupName(session.SessionId));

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
