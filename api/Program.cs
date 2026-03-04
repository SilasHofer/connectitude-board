using DotNetEnv;
using Api.Services;
using Api.Data;
using Microsoft.EntityFrameworkCore;

// Load .env file (only loads if it exists — won't fail in Azure/Docker)
Env.Load();

var builder = WebApplication.CreateBuilder(args);

// Configure for Azure App Services when in Production
if (!builder.Environment.IsDevelopment())
{
    builder.WebHost.UseAzureAppServices();
}

// Add services
builder.Services.AddControllers();
builder.Services.AddHealthChecks();

// Register ConnectitudeApiService with HttpClient support
builder.Services.AddHttpClient<ConnectitudeApiService>();

// Register CalculationService
builder.Services.AddScoped<CalculationService>();

// ---------------------------------------------------------------------------
// Database provider: auto-detect from connection string.
//   • If the string contains SQL Server keywords → use SQL Server (Azure)
//   • Otherwise fall back to SQLite (local dev / Docker)
// Priority: appsettings > DATABASE_CONNECTION env var > default SQLite
// ---------------------------------------------------------------------------
var connectionString = builder.Configuration.GetConnectionString("DatabaseConnection")
    ?? Environment.GetEnvironmentVariable("DATABASE_CONNECTION");

bool useSqlServer = !string.IsNullOrEmpty(connectionString)
    && (connectionString.Contains("Server=", StringComparison.OrdinalIgnoreCase)
        || connectionString.Contains("Initial Catalog=", StringComparison.OrdinalIgnoreCase)
        || connectionString.Contains(".database.windows.net", StringComparison.OrdinalIgnoreCase));

if (useSqlServer)
{
    Console.WriteLine("[DB] Using SQL Server (Azure)");
    builder.Services.AddDbContext<CBoardsContext>(options =>
        options.UseSqlServer(connectionString));
}
else
{
    // Default SQLite path — works for local dev and Docker (with volume mount)
    var sqliteConn = !string.IsNullOrEmpty(connectionString)
        ? connectionString
        : "Data Source=app.db";

    Console.WriteLine($"[DB] Using SQLite: {sqliteConn}");
    builder.Services.AddDbContext<CBoardsContext>(options =>
        options.UseSqlite(sqliteConn));
}

var app = builder.Build();

// Auto-create SQLite schema from model (idempotent — safe in any environment)
if (!useSqlServer)
{
    // Ensure the directory for the SQLite file exists (important inside Docker)
    var match = System.Text.RegularExpressions.Regex.Match(
        connectionString ?? "Data Source=app.db",
        @"Data Source=(.+)",
        System.Text.RegularExpressions.RegexOptions.IgnoreCase);
    if (match.Success)
    {
        var dir = Path.GetDirectoryName(match.Groups[1].Value);
        if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
    }

    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<CBoardsContext>();
    db.Database.EnsureCreated();
}

app.MapHealthChecks("/api/health");

// Serve static files from wwwroot (Angular app)
app.UseDefaultFiles();
app.UseStaticFiles();

// Map controllers
app.MapControllers();

// SPA fallback - for Angular routing (must be after API routes)
app.MapFallbackToFile("index.html");

app.Run();
