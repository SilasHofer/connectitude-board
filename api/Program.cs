using DotNetEnv;
using Api.Services;
using Api.Data;
using Api.Hubs;
using Microsoft.EntityFrameworkCore;
using Internal;
using Internal;

// Load .env file (only loads if it exists - won't fail in Azure)
Env.Load();

var builder = WebApplication.CreateBuilder(args);

// Configure for Azure App Services when in Production
if (!builder.Environment.IsDevelopment())
{
    builder.WebHost.UseAzureAppServices();
}

// Add services
builder.Services.AddControllers().AddJsonOptions(options =>
{
    options.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;
});
builder.Services.AddHealthChecks();

// Register ConnectitudeApiService with HttpClient support
builder.Services.AddHttpClient<ConnectitudeApiService>();

// Register CalculationService
builder.Services.AddScoped<CalculationService>();

// Remote-control companion feature
builder.Services.AddSingleton<RemoteControlSessionService>();
builder.Services.AddSingleton<NgrokService>();
builder.Services.AddSignalR();

// Configure for Azure App Services when in Production
var connectionString = builder.Environment.IsDevelopment()
    ? Environment.GetEnvironmentVariable("DATABASE_CONNECTION")
    : builder.Configuration.GetConnectionString("DatabaseConnection");

if (string.IsNullOrEmpty(connectionString))
{
    throw new InvalidOperationException("DATABASE_CONNECTION environment variable is not set.");
}


builder.Services.AddDbContext<CBoardsContext>(options =>
    options.UseSqlServer(connectionString, sqlOptions =>
        sqlOptions.EnableRetryOnFailure(
            maxRetryCount: 10,
            maxRetryDelay: TimeSpan.FromSeconds(30),
            errorNumbersToAdd: null)));

var app = builder.Build();

// Apply pending migrations at startup (creates DB if missing)
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<CBoardsContext>();
    db.Database.Migrate();
}

app.MapHealthChecks("/api/health");

// Serve static files from wwwroot (Angular app)
app.UseDefaultFiles();
app.UseStaticFiles();

// Map controllers
app.MapControllers();

// Remote-control SignalR hub
app.MapHub<RemoteControlHub>("/api/remote-control-hub");

// SPA fallback - for Angular routing (must be after API routes)
app.MapFallbackToFile("index.html");

app.Run();
