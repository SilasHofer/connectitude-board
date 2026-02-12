using System.Net.Http;
using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

const string BaseUrl = "https://portal.connectitude.com/api/v1";

// Health check endpoint
app.MapGet("/api/health", () => new { status = "healthy", timestamp = DateTime.UtcNow });

// Machines endpoint
app.MapGet("/api/machines", async () =>
{
    var apiKey = Environment.GetEnvironmentVariable("API_KEY");
    var apiSecret = Environment.GetEnvironmentVariable("API_SECRET");

    if (string.IsNullOrEmpty(apiKey) || string.IsNullOrEmpty(apiSecret))
    {
        app.Logger.LogError("API_KEY or API_SECRET not found in environment variables");
        return Results.Problem("API credentials not configured", statusCode: 500);
    }

    try
    {
        using var client = new HttpClient();
        var request = new HttpRequestMessage(HttpMethod.Get, $"{BaseUrl}/machines");
        request.Headers.Add("apikey", apiKey);
        request.Headers.Add("apisecret", apiSecret);

        var response = await client.SendAsync(request);
        var content = await response.Content.ReadAsStringAsync();

        if (!response.IsSuccessStatusCode)
        {
            app.Logger.LogError("Connectitude API error: HTTP {StatusCode}", response.StatusCode);
            return Results.Problem($"Connectitude API error: {response.StatusCode}", statusCode: (int)response.StatusCode);
        }

        app.Logger.LogInformation("Successfully fetched machines from Connectitude API");
        return Results.Content(content, "application/json");
    }
    catch (HttpRequestException ex)
    {
        app.Logger.LogError(ex, "Error calling Connectitude API");
        return Results.Problem($"Error: {ex.Message}", statusCode: 500);
    }
});

app.Logger.LogInformation("Starting Connectitude Board API on port 5000");
app.Run();  