using Microsoft.AspNetCore.Mvc;
using System.Text.Json;
using Api.Services;

namespace Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DeliveryController : ControllerBase
{
    private readonly ConnectitudeApiService _connectitudeService;
    private readonly CalculationService _calculationService;
    private readonly ILogger<DeliveryController> _logger;
    private static readonly string BaseUrl = Environment.GetEnvironmentVariable("API_BASE_URL")
        ?? "https://portal.connectitude.com/api/v1";

    public DeliveryController(
        ConnectitudeApiService connectitudeService,
        CalculationService calculationService, 
        ILogger<DeliveryController> logger)
    {
        _connectitudeService = connectitudeService;
        _calculationService = calculationService;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetDelivery(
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
                .MakeApiReqest(apiKey, apiSecret,valueUrl);

            string? tagForMaxSpeed = await _connectitudeService
                .GetTagIdByName(apiKey, apiSecret, nodeid, "Max Speed");

            if (string.IsNullOrEmpty(tagForMaxSpeed))
            {
                return Ok(new { message = "Tag not found", maxSpeed = 0, producedUnits = 0 });
            }

            var speedUrl =
                $"{BaseUrl}/values?from={from:yyyy-MM-ddTHH:mm:ssZ}" +
                $"&to={lastDayOfMonth:yyyy-MM-ddTHH:mm:ssZ}" +
                $"&nodeid={nodeid}" +
                $"&tagId={tagForMaxSpeed}" +
                $"&sampleRateStrategy=2";
            

            var maxSpeedJson = await _connectitudeService
                .MakeApiReqest(apiKey, apiSecret,speedUrl);
            
            var delivery = _calculationService.CaluculateDelivery(producdeUnitsJson,maxSpeedJson);

            return Ok(delivery);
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
