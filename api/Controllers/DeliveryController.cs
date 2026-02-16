using Microsoft.AspNetCore.Mvc;
using System.Text.Json;
using Api.Services;

namespace Api.Controllers;

[ApiController]
[Route("api/delivery")]
public class DeliveryController : ControllerBase
{
    private readonly ConnectitudeApiService _connectitudeService;
    private readonly ILogger<DeliveryController> _logger;
    private const string BaseUrl = "https://portal.connectitude.com/api/v1";

    public DeliveryController(
        ConnectitudeApiService connectitudeService,
        ILogger<DeliveryController> logger)
    {
        _connectitudeService = connectitudeService;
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

            string tagForProducdeUnits = await _connectitudeService
                .GetTagIdByName(apiKey, apiSecret, nodeid, "Produced Units");

            if (string.IsNullOrEmpty(tagForProducdeUnits))
            {
                return Ok(new { message = "Tag not found", producedUnits = 0 });
            }

            var producdeUnitsJson = await _connectitudeService
                .GetValuesJson(from, lastDayOfMonth, apiKey, apiSecret, nodeid, tagForProducdeUnits);

            string tagForMaxSpeed = await _connectitudeService
                .GetTagIdByName(apiKey, apiSecret, nodeid, "Max Speed");

            var maxSpeedJson = await _connectitudeService
                .GetValuesJson(from, lastDayOfMonth, apiKey, apiSecret, nodeid, tagForMaxSpeed);
            
            var delivery = CaluculateDelivery(producdeUnitsJson,maxSpeedJson);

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
    public string CaluculateDelivery(string producdeUnits, string maxSpeed)
    {
        var producdeUnitsValues = ProcessJson(producdeUnits, values => {
            var list = values.ToList();
            return list.Last() - list.First();
        });

        var maxSpeedValues = ProcessJson(maxSpeed, values => {
            return (long)values.Average();
        });

        var finalResult = producdeUnitsValues.Keys.Union(maxSpeedValues.Keys)
            .ToDictionary(
                date => date,
                date => {
                    double actualUnits = producdeUnitsValues.ContainsKey(date) ? producdeUnitsValues[date] : 0;
                    double maxSpeedPerMin = maxSpeedValues.ContainsKey(date) ? maxSpeedValues[date] : 0;

                    double potentialMaxUnits = maxSpeedPerMin * 60 * 24;

                    if (potentialMaxUnits <= 0) return 0.0;


                    double efficiency = (actualUnits / potentialMaxUnits) * 100;


                    return Math.Round(efficiency, 2);
                }
            );
        
        return JsonSerializer.Serialize(finalResult, new JsonSerializerOptions { WriteIndented = true });
    }
    private Dictionary<string, long> ProcessJson(string json, Func<IEnumerable<long>, long> calculation)
    {
        using var doc = JsonDocument.Parse(json);
        var firstSeries = doc.RootElement.EnumerateArray().FirstOrDefault();
        if (firstSeries.ValueKind == JsonValueKind.Undefined) return new Dictionary<string, long>();

        return firstSeries.GetProperty("values").EnumerateArray()
            .Select(v => new {
                Date = DateTimeOffset.FromUnixTimeMilliseconds(v[0].GetInt64()).Date.ToString("yyyy-MM-dd"),
                Val = v[1].ValueKind == JsonValueKind.Number ? v[1].GetInt64() : (long?)null
            })
            .Where(x => x.Val.HasValue) 
            .GroupBy(x => x.Date)
            .ToDictionary(g => g.Key, g => calculation(g.Select(x => x.Val.Value)));
    }


}
