using Microsoft.AspNetCore.Mvc;
using System.Text.Json;

namespace Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CostController : ControllerBase
{
    private readonly HttpClient _httpClient;
    private readonly ILogger<CostController> _logger;
    private const string BaseUrl = "https://portal.connectitude.com/api/v1";
    private const decimal WasteThreshold = 2000m;

    public CostController(
        IHttpClientFactory httpClientFactory, 
        ILogger<CostController> logger)
    {
        _httpClient = httpClientFactory.CreateClient();
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetCostStatus(
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null)
    {
        var apiKey = Environment.GetEnvironmentVariable("API_KEY");
        var apiSecret = Environment.GetEnvironmentVariable("API_SECRET");

        if (string.IsNullOrEmpty(apiKey) || string.IsNullOrEmpty(apiSecret))
        {
            _logger.LogError("API_KEY or API_SECRET not found in environment variables");
            return Problem("API credentials not configured", statusCode: 500);
        }
        
        var fromDate = from ?? DateTime.Today;
        var toDate = to ?? DateTime.Today.AddDays(1).AddSeconds(-1);
        
        if (fromDate > toDate)
        {
            return BadRequest(new { error = "Start date must be before end date" });
        }

        try
        {
            var fromFormatted = fromDate.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ");
            var toFormatted = toDate.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ");
            
            var url = $"{BaseUrl}/events?type=Waste&from={fromFormatted}&to={toFormatted}";
            var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.Add("apikey", apiKey);
            request.Headers.Add("apisecret", apiSecret);

            var response = await _httpClient.SendAsync(request);
            var content = await response.Content.ReadAsStringAsync();
            
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Connectitude API error: HTTP {StatusCode}", response.StatusCode);
                return Problem($"Connectitude API error: {response.StatusCode}", statusCode: (int)response.StatusCode);
            }
            
            var wasteData = JsonSerializer.Deserialize<List<WasteEventGroup>>(content, new JsonSerializerOptions 
            { 
                PropertyNameCaseInsensitive = true 
            });

            decimal totalWaste = 0;
            int eventCount = 0;

            if (wasteData != null)
            {
                foreach (var group in wasteData)
                {
                    if (group.Events != null)
                    {
                        foreach (var evt in group.Events)
                        {
                            if (decimal.TryParse(evt.Value, out decimal wasteValue))
                            {
                                totalWaste += wasteValue;
                                eventCount++;
                            }
                        }
                    }
                }
            }

            var flag = totalWaste <= WasteThreshold ? "green" : "red";

            var result = new WasteStatusResponse
            {
                Flag = flag,
                TotalWaste = totalWaste,
                EventCount = eventCount,
                From = fromDate,
                To = toDate
            };

            _logger.LogInformation("Successfully fetched waste events. Total: {TotalWaste}, Flag: {Flag}", 
                totalWaste, flag);
            
            return Ok(result);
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