using System.Text.Json;

namespace Api.Services;

/// <summary>
/// Detects a running ngrok tunnel by querying ngrok's local API (http://localhost:4040).
/// Used only in local development — when REMOTE_CONTROL_PUBLIC_URL is set (e.g. on Azure),
/// this service is bypassed entirely.
/// </summary>
public class NgrokService
{
    private readonly HttpClient _http;
    private readonly ILogger<NgrokService> _logger;
    private string? _cachedUrl;

    public NgrokService(ILogger<NgrokService> logger)
    {
        _http = new HttpClient { Timeout = TimeSpan.FromSeconds(2) };
        _logger = logger;
    }

    /// <summary>
    /// Returns the first HTTPS tunnel URL from a running ngrok process, or null if ngrok is not running.
    /// Result is cached for the lifetime of the application.
    /// </summary>
    public async Task<string?> GetTunnelUrlAsync()
    {
        if (_cachedUrl != null)
            return _cachedUrl;

        try
        {
            var json = await _http.GetStringAsync("http://localhost:4040/api/tunnels");
            using var doc = JsonDocument.Parse(json);
            var tunnels = doc.RootElement.GetProperty("tunnels");

            foreach (var tunnel in tunnels.EnumerateArray())
            {
                var publicUrl = tunnel.GetProperty("public_url").GetString();
                // Prefer HTTPS tunnel
                if (publicUrl != null && publicUrl.StartsWith("https://"))
                {
                    _cachedUrl = publicUrl;
                    _logger.LogInformation("ngrok tunnel detected: {Url}", _cachedUrl);
                    return _cachedUrl;
                }
            }

            // Fall back to HTTP tunnel if no HTTPS found
            foreach (var tunnel in tunnels.EnumerateArray())
            {
                var publicUrl = tunnel.GetProperty("public_url").GetString();
                if (publicUrl != null)
                {
                    _cachedUrl = publicUrl;
                    _logger.LogInformation("ngrok tunnel detected: {Url}", _cachedUrl);
                    return _cachedUrl;
                }
            }
        }
        catch
        {
            // ngrok not running — that's fine in production or when not needed
        }

        return null;
    }
}
