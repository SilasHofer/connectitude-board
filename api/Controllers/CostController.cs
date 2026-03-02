using Microsoft.AspNetCore.Mvc;
using System.Text.Json;
using Api.Services;

namespace Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CostController : ControllerBase
{
    private readonly ConnectitudeApiService _connectitudeService;
    private readonly CalculationService _calculationService;

    private readonly ILogger<CostController> _logger;
    private static readonly string BaseUrl = Environment.GetEnvironmentVariable("API_BASE_URL")
        ?? "https://portal.connectitude.com/api/v1";
    private const decimal WasteThreshold = 2000m;

    public CostController(
        ConnectitudeApiService connectitudeService,
        CalculationService calculationService, 
        ILogger<CostController> logger)
    {
        _connectitudeService = connectitudeService;
        _calculationService = calculationService;

        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetCostStatus(
        [FromQuery] DateTime from)
    {
        var apiKey = Environment.GetEnvironmentVariable("API_KEY");
        var apiSecret = Environment.GetEnvironmentVariable("API_SECRET");

        if (string.IsNullOrEmpty(apiKey) || string.IsNullOrEmpty(apiSecret))
        {
            _logger.LogError("API_KEY or API_SECRET not found in environment variables");
            return Problem("API credentials not configured", statusCode: 500);
        }
        
        var lastDayOfMonth = new DateTime(
                from.Year,
                from.Month,
                DateTime.DaysInMonth(from.Year, from.Month))
                .AddDays(1)
                .AddTicks(-1);
        
        if (from > lastDayOfMonth)
        {
            return BadRequest(new { error = "Start date must be before end date" });
        }

        try
        {
            var fromFormatted = from.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ");
            var toFormatted = lastDayOfMonth.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ");

            var wasteUrl =
                $"{BaseUrl}/events?type=Waste&from={fromFormatted:yyyy-MM-ddTHH:mm:ssZ}" +
                $"&to={toFormatted:yyyy-MM-ddTHH:mm:ssZ}";
            

            var content = await _connectitudeService
                .MakeApiReqest(apiKey, apiSecret,wasteUrl);
                
            var dailyWasteJson = _calculationService.CalculateWaste(content);

            try
            {
                var wasteDict = JsonSerializer.Deserialize<Dictionary<string, decimal>>(dailyWasteJson);
                if (wasteDict == null || wasteDict.Count == 0)
                {
                    var generated = new Dictionary<string, decimal>();
                    var startDate = new DateTime(from.Year, from.Month, 1);
                    var lastDay = new DateTime(from.Year, from.Month, DateTime.DaysInMonth(from.Year, from.Month));
                    var endDate = lastDay > DateTime.Today ? DateTime.Today : lastDay;
                    for (var d = startDate; d <= endDate; d = d.AddDays(1))
                    {
                        generated[d.ToString("yyyy-MM-dd")] = 0m;
                    }

                    dailyWasteJson = JsonSerializer.Serialize(generated);
                }
            }
            catch (JsonException ex)
            {
                _logger.LogError(ex, "Error deserializing daily waste; generating empty month");
                var generated = new Dictionary<string, decimal>();
                var startDate = new DateTime(from.Year, from.Month, 1);
                var lastDay = new DateTime(from.Year, from.Month, DateTime.DaysInMonth(from.Year, from.Month));
                var endDate = lastDay > DateTime.Today ? DateTime.Today : lastDay;
                for (var d = startDate; d <= endDate; d = d.AddDays(1))
                {
                    generated[d.ToString("yyyy-MM-dd")] = 0m;
                }

                dailyWasteJson = JsonSerializer.Serialize(generated);
            }

            var dailyCostJson = _calculationService.CalculateCost(dailyWasteJson);

            _logger.LogInformation("Successfully fetched cost events");
            
            return Ok(dailyCostJson);
        }
        catch (JsonException ex)
        {
            _logger.LogError(ex, "Error parsing waste events response");
            return Problem($"Error parsing response: {ex.Message}", statusCode: 500);
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "Error calling Connectitude API");
            return Problem($"Error: {ex.Message}", statusCode: 500);
        }
    }
}

public class WasteStatusResponse
{
    public string Flag { get; set; } = string.Empty;
    public decimal TotalWaste { get; set; }
    public int EventCount { get; set; }
    public Dictionary<string, decimal> DailyWaste { get; set; } = new();
    public DateTime From { get; set; }
    public DateTime To { get; set; }
}

public class WasteEventGroup
{
    public EventConfig? EventConfig { get; set; }
    public List<WasteEvent>? Events { get; set; }
    public int NodeId { get; set; }
}

public class EventConfig
{
    public string? Id { get; set; }
    public string? Name { get; set; }
    public string? Type { get; set; }
}

public class WasteEvent
{
    public string? Id { get; set; }
    public DateTime? CreatedTime { get; set; }
    public DateTime? ClassifiedTime { get; set; }
    public string? EventConfigId { get; set; }
    public string? LossTreeNodeId { get; set; }
    public string? Value { get; set; }
}
