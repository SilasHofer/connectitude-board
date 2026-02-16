using Microsoft.AspNetCore.Mvc;
using System.Text.Json;
using Api.Services;

namespace Api.Controllers;

[ApiController]
[Route("api/producedunits")]
public class ProducedUnitsController : ControllerBase
{
    private readonly ConnectitudeApiService _connectitudeService;
    private readonly ILogger<ProducedUnitsController> _logger;
    private static readonly string BaseUrl = Environment.GetEnvironmentVariable("API_BASE_URL")
        ?? "https://portal.connectitude.com/api/v1";

    public ProducedUnitsController(
        ConnectitudeApiService connectitudeService,
        ILogger<ProducedUnitsController> logger)
    {
        _connectitudeService = connectitudeService;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetProducedUnits([FromQuery] string nodeid)
    {
        if (string.IsNullOrEmpty(nodeid))
        {
            _logger.LogWarning("ProducedUnits requested without nodeid.");
            return BadRequest("nodeid is required");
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
            var tagId = await _connectitudeService.GetTagIdByName(apiKey, apiSecret, nodeid, "Produced Units");

            if (string.IsNullOrEmpty(tagId))
            {
                _logger.LogWarning("No tag found for Produced Units on node {NodeId}", nodeid);
                return Ok(new { producedUnits = 0 });
            }

            var from = DateTime.UtcNow.Date.AddDays(-1);
            var to = from.AddDays(1).AddTicks(-1);

            var json = await _connectitudeService
                .GetValuesJson(from, to, apiKey, apiSecret, nodeid, tagId);

            var producedUnits = CalculateProducedUnits(json);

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

    private long CalculateProducedUnits(string json)
    {
        using var doc = JsonDocument.Parse(json);

        var firstSeries = doc.RootElement.EnumerateArray().FirstOrDefault();

        if (firstSeries.ValueKind == JsonValueKind.Undefined)
            return 0;

        var values = firstSeries.GetProperty("values");
        var len = values.GetArrayLength();

        if (len < 2)
            return 0;

        var firstAmount = values[0][1].GetInt64();
        var lastAmount = values[len - 1][1].GetInt64();

        return lastAmount - firstAmount;
    }
}
