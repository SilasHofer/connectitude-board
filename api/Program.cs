using DotNetEnv;
using Api.Services;

Env.Load();

var builder = WebApplication.CreateBuilder(args);

// Add services
builder.Services.AddControllers();
builder.Services.AddHealthChecks();

// Register ConnectitudeApiService with HttpClient support
builder.Services.AddHttpClient<ConnectitudeApiService>();

// Register CalculationService
builder.Services.AddScoped<CalculationService>();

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
