using DotNetEnv;
using Api.Services;
using Api.Services.AI.Abstractions;
using Api.Services.AI.Implementations;
using Api.Services.AI.Models;
using Api.Data;
using Api.Hubs;
using Api.Repositories;
using Microsoft.EntityFrameworkCore;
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

// AI Widget Management
var aiOptions = builder.Configuration.GetSection("AiOptions").Get<AiOptions>() ?? new AiOptions();
// Allow env-var overrides for AI settings (consistent with existing env-var patterns)
aiOptions.Provider = Environment.GetEnvironmentVariable("AI_PROVIDER") ?? aiOptions.Provider;
aiOptions.OllamaBaseUrl = Environment.GetEnvironmentVariable("AI_OLLAMA_BASE_URL") ?? aiOptions.OllamaBaseUrl;
aiOptions.OllamaModel = Environment.GetEnvironmentVariable("AI_OLLAMA_MODEL") ?? aiOptions.OllamaModel;
aiOptions.OpenAiModel = Environment.GetEnvironmentVariable("AI_OPENAI_MODEL") ?? aiOptions.OpenAiModel;
aiOptions.OpenAiApiKey = Environment.GetEnvironmentVariable("AI_OPENAI_API_KEY") ?? aiOptions.OpenAiApiKey;
aiOptions.AzureDeploymentName = Environment.GetEnvironmentVariable("AI_AZURE_DEPLOYMENT_NAME") ?? aiOptions.AzureDeploymentName;
aiOptions.AzureEndpoint = Environment.GetEnvironmentVariable("AI_AZURE_ENDPOINT") ?? aiOptions.AzureEndpoint;
aiOptions.AzureApiKey = Environment.GetEnvironmentVariable("AI_AZURE_API_KEY") ?? aiOptions.AzureApiKey;

builder.Services.AddSingleton(aiOptions);
builder.Services.AddSingleton<IWidgetCatalog, WidgetCatalog>();

if (string.Equals(aiOptions.Provider, "AzureOpenAi", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddSingleton<IAiKernelFactory, AzureOpenAiKernelFactory>();
}
else if (string.Equals(aiOptions.Provider, "OpenAi", StringComparison.OrdinalIgnoreCase)
         || string.Equals(aiOptions.Provider, "OpenAI", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddSingleton<IAiKernelFactory, OpenAiKernelFactory>();
}
else
{
    // Default / legacy: local Ollama
    builder.Services.AddSingleton<IAiKernelFactory, OllamaKernelFactory>();
}

builder.Services.AddScoped<IAiValidator, AiValidator>();
builder.Services.AddScoped<IAiWidgetOrchestrator, AiWidgetOrchestrator>();

// Speech-to-Text: OpenAI Whisper API (cloud, fast) or local Whisper.net (CPU, slow).
var sttOptions = builder.Configuration.GetSection("SttOptions").Get<SttOptions>() ?? new SttOptions();
sttOptions.Provider = Environment.GetEnvironmentVariable("STT_PROVIDER") ?? sttOptions.Provider;
sttOptions.ModelName = Environment.GetEnvironmentVariable("STT_MODEL") ?? sttOptions.ModelName;
sttOptions.Language = Environment.GetEnvironmentVariable("STT_LANGUAGE") ?? sttOptions.Language;
builder.Services.AddSingleton(sttOptions);

var useOpenAiStt = string.Equals(sttOptions.Provider, "OpenAi", StringComparison.OrdinalIgnoreCase)
    || string.Equals(sttOptions.Provider, "OpenAI", StringComparison.OrdinalIgnoreCase)
    || (string.IsNullOrWhiteSpace(sttOptions.Provider) && !string.IsNullOrWhiteSpace(aiOptions.OpenAiApiKey));

if (useOpenAiStt)
{
    builder.Services.AddHttpClient();
    builder.Services.AddSingleton<ISttProvider, OpenAiSttProvider>();
    Console.WriteLine("[STT] Using OpenAI Whisper (cloud) — fast. AI_OPENAI_API_KEY detected.");
}
else
{
    builder.Services.AddSingleton<ISttProvider, WhisperSttProvider>();
    Console.WriteLine("[STT] Using local Whisper.net (CPU) — slow. Set AI_OPENAI_API_KEY or STT_PROVIDER=OpenAi to switch.");
}

// Remote-control companion feature
builder.Services.AddScoped<WidgetStateRepositoryRegistry>();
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


// Local-dev fallback: allow Sqlite when the connection string isn't SqlServer-shaped.
// Mirrors the heuristic in CBoardsContext.OnConfiguring so EF runtime and EF tooling agree.
bool isSqlServer = connectionString!.Contains("Server=", StringComparison.OrdinalIgnoreCase)
    || connectionString!.Contains(".database.windows.net", StringComparison.OrdinalIgnoreCase);

builder.Services.AddDbContext<CBoardsContext>(options =>
{
    if (isSqlServer)
    {
        options.UseSqlServer(connectionString, sqlOptions =>
            sqlOptions.EnableRetryOnFailure(
                maxRetryCount: 10,
                maxRetryDelay: TimeSpan.FromSeconds(30),
                errorNumbersToAdd: null));
    }
    else
    {
        options.UseSqlite(connectionString);
    }
});

var app = builder.Build();

// Apply pending migrations at startup (creates DB if missing).
// For the local Sqlite fallback we build the schema from the current model instead
// of replaying SqlServer-shaped migrations.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<CBoardsContext>();
    if (isSqlServer)
        db.Database.Migrate();
    else
        db.Database.EnsureCreated();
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
