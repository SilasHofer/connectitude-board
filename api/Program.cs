using DotNetEnv;
using Api.Services;
using Api.Data;
using Microsoft.EntityFrameworkCore;

// Load .env file (only loads if it exists - won't fail in Azure)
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

// Database: SQLite for Development, SQL Server (Azure) for Production
if (builder.Environment.IsDevelopment())
{
    // SQLite — reads from appsettings.Development.json, defaults to app.db
    var sqliteConnection = builder.Configuration.GetConnectionString("DatabaseConnection");
    if (string.IsNullOrEmpty(sqliteConnection)) sqliteConnection = "Data Source=app.db";
    builder.Services.AddDbContext<CBoardsContext>(options =>
        options.UseSqlite(sqliteConnection));
}
else
{
    // SQL Server — Azure production database
    var connectionString = builder.Configuration.GetConnectionString("DatabaseConnection")
        ?? Environment.GetEnvironmentVariable("DATABASE_CONNECTION")
        ?? throw new InvalidOperationException("DatabaseConnection is not configured for production.");
    builder.Services.AddDbContext<CBoardsContext>(options =>
        options.UseSqlServer(connectionString));
}

var app = builder.Build();

// In Development: auto-create SQLite schema from model (no migrations needed)
if (app.Environment.IsDevelopment())
{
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
