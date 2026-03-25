using Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers;

/// <summary>
/// REST endpoints for creating and querying remote-control sessions.
/// The real-time communication happens over the SignalR hub at /api/remote-control-hub.
/// </summary>
[ApiController]
[Route("api/remote-control")]
public class RemoteControlController : ControllerBase
{
    private readonly RemoteControlSessionService _sessions;
    private readonly IConfiguration _configuration;
    private readonly NgrokService _ngrok;

    public RemoteControlController(
        RemoteControlSessionService sessions,
        IConfiguration configuration,
        NgrokService ngrok)
    {
        _sessions = sessions;
        _configuration = configuration;
        _ngrok = ngrok;
    }

    /// <summary>Creates a new session and returns its ID.</summary>
    [HttpPost("sessions")]
    public IActionResult CreateSession()
    {
        var session = _sessions.CreateSession();
        return Ok(new
        {
            session.SessionId,
            session.ExpiresAt,
            controllerUrl = BuildControllerUrl(session.SessionId)
        });
    }

    /// <summary>Returns session info (without internal connection IDs).</summary>
    [HttpGet("sessions/{sessionId}")]
    public IActionResult GetSession(string sessionId)
    {
        var session = _sessions.GetSession(sessionId);
        if (session is null) return NotFound();

        return Ok(new
        {
            session.SessionId,
            session.ExpiresAt,
            hasBoard = session.BoardConnectionId != null,
            hasController = session.ControllerConnectionId != null
        });
    }

    /// <summary>
    /// Returns the public URL and SignalR endpoint for this environment.
    /// Priority: REMOTE_CONTROL_PUBLIC_URL env var → ngrok tunnel (local dev) → empty (falls back to window.location.origin on frontend).
    /// </summary>
    [HttpGet("config")]
    public async Task<IActionResult> GetConfig()
    {
        var publicUrl = await ResolvePublicUrlAsync();

        return Ok(new
        {
            publicUrl,
            hubEndpoint = "/api/remote-control-hub"
        });
    }

    private string BuildControllerUrl(string sessionId)
    {
        var publicUrl = _configuration["REMOTE_CONTROL_PUBLIC_URL"]
            ?? _configuration["RemoteControl:PublicUrl"]
            ?? string.Empty;

        if (string.IsNullOrEmpty(publicUrl))
            return $"/remote/{sessionId}";

        return $"{publicUrl.TrimEnd('/')}/remote/{sessionId}";
    }

    private async Task<string> ResolvePublicUrlAsync()
    {
        // 1. Explicit env var — always wins (used in Azure / Docker / manual override)
        var configured = _configuration["REMOTE_CONTROL_PUBLIC_URL"]
            ?? _configuration["RemoteControl:PublicUrl"];

        if (!string.IsNullOrEmpty(configured))
            return configured;

        // 2. Local dev — auto-detect a running ngrok tunnel
        var ngrokUrl = await _ngrok.GetTunnelUrlAsync();
        if (ngrokUrl != null)
            return ngrokUrl;

        // 3. Nothing found — frontend will use window.location.origin
        return string.Empty;
    }
}
