using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);

// ─── Services ─────────────────────────────────────────────────────────────────

// HttpClient for calling external Connectitude API
builder.Services.AddHttpClient("Connectitude", client =>
{
    client.BaseAddress = new Uri("https://portal.connectitude.com/api/v1/");
});

// CORS so the Angular dev server (localhost:4200) can call us during local dev
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();

// ─── Middleware ────────────────────────────────────────────────────────────────

app.UseCors();

// Serve Angular SPA from wwwroot/ (production: built files are copied here by Docker)
app.UseDefaultFiles();   // serves index.html for "/"
app.UseStaticFiles();    // serves JS, CSS, assets

// ─── API Endpoints ────────────────────────────────────────────────────────────

// GET /api/machines – proxies to the external Connectitude API
app.MapGet("/api/machines", async (IHttpClientFactory httpFactory, IConfiguration config) =>
{
    var apiKey = config["API_KEY"] ?? Environment.GetEnvironmentVariable("API_KEY");
    var apiSecret = config["API_SECRET"] ?? Environment.GetEnvironmentVariable("API_SECRET");

    if (string.IsNullOrEmpty(apiKey) || string.IsNullOrEmpty(apiSecret))
    {
        return Results.Problem("API_KEY or API_SECRET is not configured.", statusCode: 500);
    }

    var client = httpFactory.CreateClient("Connectitude");
    var request = new HttpRequestMessage(HttpMethod.Get, "machines");
    request.Headers.Add("apikey", apiKey);
    request.Headers.Add("apisecret", apiSecret);

    var response = await client.SendAsync(request);

    if (!response.IsSuccessStatusCode)
    {
        return Results.Problem(
            $"Connectitude API returned {response.StatusCode}",
            statusCode: (int)response.StatusCode);
    }

    var content = await response.Content.ReadAsStringAsync();
    var json = JsonDocument.Parse(content);
    return Results.Json(json.RootElement);
});

// GET /api/health – useful for Azure App Service health probes
app.MapGet("/api/health", () => Results.Ok(new { status = "healthy" }));

// SPA fallback: any route that isn't a file or /api/* returns index.html
// so Angular client-side routing works
app.MapFallbackToFile("index.html");

app.Run();
