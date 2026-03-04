using Microsoft.AspNetCore.Mvc;
using System.Text.Json;
using Api.Services;

namespace Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProducedUnitsController : ControllerBase
{
    private readonly ConnectitudeApiService _connectitudeService;
    private readonly CalculationService _calculationService;
    private readonly ILogger<ProducedUnitsController> _logger;
    private static readonly string BaseUrl = Environment.GetEnvironmentVariable("API_BASE_URL")
        ?? "https://portal.connectitude.com/api/v1";

    public ProducedUnitsController(
        ConnectitudeApiService connectitudeService,
        CalculationService calculationService, 
        ILogger<ProducedUnitsController> logger)
    {
        _connectitudeService = connectitudeService;
        _calculationService = calculationService;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetProducedUnits([FromQuery] string nodeid,[FromQuery] int daysago)
    {
        if (string.IsNullOrEmpty(nodeid))
        {
            _logger.LogWarning("ProducedUnits requested without nodeid.");
            return BadRequest("nodeid is required");
        }

        if (daysago < 0)
        {
            _logger.LogWarning("ProducedUnits requested with invalid daysago: {daysago}", daysago);
            return BadRequest("daysago must be 0 or greater");
        }

        var apiKey = Environment.GetEnvironmentVariable("API_KEY");
        var apiSecret = Environment.GetEnvironmentVariable("API_SECRET");

        if (string.IsNullOrEmpty(apiKey) || string.IsNullOrEmpty(apiSecret))
        {
            _logger.LogError("API credentials missing.");
            return Problem("API credentials not configured", statusCode: 500);
        }

        try
        {
            string? tagId = await _connectitudeService.GetTagIdByName(apiKey, apiSecret, nodeid, "Produced Units");

            if (string.IsNullOrEmpty(tagId))
            {
                _logger.LogWarning("No tag found for Produced Units on node {NodeId}", nodeid);
                return Ok(new { producedUnits = 0 });
            }

            var from = DateTime.UtcNow.Date.AddDays(-daysago);
            var to = from.AddDays(1).AddTicks(-1);

            var valueUrl =
                $"{BaseUrl}/values?from={from:yyyy-MM-ddTHH:mm:ssZ}" +
                $"&to={to:yyyy-MM-ddTHH:mm:ssZ}" +
                $"&nodeid={nodeid}" +
                $"&tagId={tagId}" +
                $"&sampleRateStrategy=2";

            var json = await _connectitudeService
                .MakeApiReqest(apiKey, apiSecret, valueUrl);

            var producedUnits = _calculationService.CalculateProducedUnits(json);

            _logger.LogInformation("Produced units for node {NodeId}: {Value}", nodeid, producedUnits);

            return Ok(new { producedUnits });
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "HTTP error calling Connectitude API");
            return Problem($"Network error: {ex.Message}", statusCode: 502);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error");
            return Problem($"Internal Server Error: {ex.Message}", statusCode: 500);
        }
    }
}
