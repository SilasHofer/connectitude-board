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

// Get connection string from environment variable
var connectionString = Environment.GetEnvironmentVariable("DATABASE_CONNECTION");

if (string.IsNullOrEmpty(connectionString))
{
    throw new InvalidOperationException("DATABASE_CONNECTION environment variable is not set.");
}

// Register DbContext with SQL Server
builder.Services.AddDbContext<CBoardsContext>(options =>
    options.UseSqlServer(connectionString));

var app = builder.Build();

app.MapHealthChecks("/api/health");

// Serve static files from wwwroot (Angular app)
app.UseDefaultFiles();
app.UseStaticFiles();

// Map controllers
app.MapControllers();

// SPA fallback - for Angular routing (must be after API routes)
app.MapFallbackToFile("index.html");

app.Run();
