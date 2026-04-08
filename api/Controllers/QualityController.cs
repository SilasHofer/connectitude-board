using Microsoft.AspNetCore.Mvc;
using System.Text.Json;
using Api.Services;
using System;
using System.Diagnostics;

namespace Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class QualityController : ControllerBase
{
    private readonly ConnectitudeApiService _connectitudeService;

    private readonly CalculationService _calculationService;
    private readonly ILogger<QualityController> _logger;
    private static readonly string BaseUrl = Environment.GetEnvironmentVariable("API_BASE_URL")
        ?? "https://portal.connectitude.com/api/v1";

    public QualityController(
        ConnectitudeApiService connectitudeService,
        CalculationService calculationService, 
        ILogger<QualityController> logger)
    {
        _connectitudeService = connectitudeService;
        _calculationService = calculationService;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetQuality(
        [FromQuery] string nodeid,
        [FromQuery] DateTime from)

    {
        if (string.IsNullOrEmpty(nodeid))
        {
            return BadRequest("nodeid is required");
        }

        var apiKey = Environment.GetEnvironmentVariable("API_KEY");
        var apiSecret = Environment.GetEnvironmentVariable("API_SECRET");

        if (string.IsNullOrEmpty(apiKey) || string.IsNullOrEmpty(apiSecret))
        {
            _logger.LogError("API_KEY or API_SECRET not found in environment variables");
            return Problem("API credentials not configured", statusCode: 500);
        }

        try
        {
            var lastDayOfMonth = new DateTime(
                from.Year,
                from.Month,
                DateTime.DaysInMonth(from.Year, from.Month))
                .AddDays(1)
                .AddTicks(-1);

            string? tagForProducdeUnits = await _connectitudeService
                .GetTagIdByName(apiKey, apiSecret, nodeid, "Produced Units");

            if (string.IsNullOrEmpty(tagForProducdeUnits))
            {
                return Ok(new { message = "Tag not found", producedUnits = 0 });
            }

            var valueUrl =
                $"{BaseUrl}/values?from={from:yyyy-MM-ddTHH:mm:ssZ}" +
                $"&to={lastDayOfMonth:yyyy-MM-ddTHH:mm:ssZ}" +
                $"&nodeid={nodeid}" +
                $"&tagId={tagForProducdeUnits}" +
                $"&sampleRateStrategy=2";

            var producdeUnitsJson = await _connectitudeService
                .MakeApiReqest(apiKey, apiSecret, valueUrl);
            
            var wasteUrl =
                $"{BaseUrl}/events?type=Waste&from={from:yyyy-MM-ddTHH:mm:ssZ}" +
                $"&to={lastDayOfMonth:yyyy-MM-ddTHH:mm:ssZ}";
            

            var wastesJson = await _connectitudeService
                .MakeApiReqest(apiKey, apiSecret,wasteUrl);

            var dailyWaste = _calculationService.CalculateWaste(wastesJson);

            try
            {
                var wasteDict = JsonSerializer.Deserialize<Dictionary<string, decimal>>(dailyWaste);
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
                    dailyWaste = JsonSerializer.Serialize(generated);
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
                dailyWaste = JsonSerializer.Serialize(generated);
            }

            var result = _calculationService.CaluculateQuality(producdeUnitsJson,dailyWaste);

            return Ok(result);
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "Error calling Connectitude API");
            return Problem($"Error: {ex.Message}", statusCode: 500);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error");
            return Problem($"Unexpected error: {ex.Message}", statusCode: 500);
        }
    }

}
