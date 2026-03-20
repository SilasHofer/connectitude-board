using System.Collections.Concurrent;
using Api.Models.RemoteControl;

namespace Api.Services;

/// <summary>
/// Thread-safe in-memory store for remote-control sessions.
/// Sessions are ephemeral and do not need database persistence.
/// </summary>
public class RemoteControlSessionService
{
    private readonly ConcurrentDictionary<string, RemoteSession> _sessions = new();
    private static readonly TimeSpan DefaultTtl = TimeSpan.FromMinutes(60);

    public RemoteSession CreateSession()
    {
        PurgeExpired();

        var session = new RemoteSession
        {
            SessionId = Guid.NewGuid().ToString("N")[..8],
            ExpiresAt = DateTime.UtcNow.Add(DefaultTtl)
        };

        _sessions[session.SessionId] = session;
        return session;
    }

    public RemoteSession? GetSession(string sessionId)
    {
        if (_sessions.TryGetValue(sessionId, out var session) && session.IsActive)
            return session;

        return null;
    }

    public bool TryJoinAsBoard(string sessionId, string connectionId)
    {
        var session = GetSession(sessionId);
        if (session is null) return false;

        session.BoardConnectionId = connectionId;
        return true;
    }

    public bool TryJoinAsController(string sessionId, string connectionId)
    {
        var session = GetSession(sessionId);
        if (session is null) return false;

        session.ControllerConnectionId = connectionId;
        return true;
    }

    public void Disconnect(string connectionId)
    {
        foreach (var session in _sessions.Values)
        {
            if (session.BoardConnectionId == connectionId)
                session.BoardConnectionId = null;
            if (session.ControllerConnectionId == connectionId)
                session.ControllerConnectionId = null;
        }
    }

    public RemoteSession? FindByConnection(string connectionId)
    {
        return _sessions.Values.FirstOrDefault(s =>
            s.IsActive &&
            (s.BoardConnectionId == connectionId || s.ControllerConnectionId == connectionId));
    }

    public void RemoveSession(string sessionId)
    {
        _sessions.TryRemove(sessionId, out _);
    }

    private void PurgeExpired()
    {
        var expired = _sessions.Where(kv => !kv.Value.IsActive).Select(kv => kv.Key).ToList();
        foreach (var key in expired)
            _sessions.TryRemove(key, out _);
    }
}
