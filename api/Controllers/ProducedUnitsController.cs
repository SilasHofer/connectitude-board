using Microsoft.AspNetCore.Mvc;
using System.Net.Http.Headers;
using System.Text.Json;

namespace Api.Controllers;

[ApiController]
[Route("api/producedunits")]
public class ProducedUnitsController : ControllerBase
{
    private readonly HttpClient _httpClient;
    private readonly ILogger<ProducedUnitsController> _logger;
    private static readonly string BaseUrl = Environment.GetEnvironmentVariable("API_BASE_URL")
        ?? "https://portal.connectitude.com/api/v1";

    public ProducedUnitsController(
        IHttpClientFactory httpClientFactory,
        ILogger<ProducedUnitsController> logger)
    {
        _httpClient = httpClientFactory.CreateClient();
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
            // Get TagId for "Produced Units"
            var tagId = await GetTagIdByName(apiKey, apiSecret, nodeid, "Produced Units");
            if (string.IsNullOrEmpty(tagId))
            {
                _logger.LogWarning("No tag found for Produced Units on node {NodeId}", nodeid);
                return Ok(new { producedUnits = 0 });
            }

            var json = await GetProduceUnitJson(apiKey, apiSecret, nodeid, tagId);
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

    private async Task<string> GetTagIdByName(string apiKey, string apiSecret, string nodeid, string targetName)
    {
        var url = $"{BaseUrl}/tags?nodeid={nodeid}";
        var request = CreateRequest(HttpMethod.Get, url, apiKey, apiSecret);

        var response = await _httpClient.SendAsync(request);
        var content = await response.Content.ReadAsStringAsync();

        EnsureJsonResponse(response, content);

        using var doc = JsonDocument.Parse(content);

        foreach (var element in doc.RootElement.EnumerateArray())
        {
            var name = element.GetProperty("name").GetString();
            if (!string.IsNullOrEmpty(name) &&
                name.Contains(targetName, StringComparison.OrdinalIgnoreCase))
            {
                return element.GetProperty("id").GetString();
            }
        }

        return null;
    }

    private async Task<string> GetProduceUnitJson(string apiKey, string apiSecret, string nodeid, string tagId)
    {
        var from = DateTime.UtcNow.Date.AddDays(-1);
        var to = from.AddDays(1).AddTicks(-1);

        var url =
            $"{BaseUrl}/values?from={from:yyyy-MM-ddTHH:mm:ssZ}" +
            $"&to={to:yyyy-MM-ddTHH:mm:ssZ}" +
            $"&nodeid={nodeid}" +
            $"&tagId={tagId}" +
            $"&sampleRateStrategy=2";

        var request = CreateRequest(HttpMethod.Get, url, apiKey, apiSecret);

        var response = await _httpClient.SendAsync(request);
        var content = await response.Content.ReadAsStringAsync();

        EnsureJsonResponse(response, content);

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("Connectitude API error {Status}: {Content}",
                response.StatusCode, content);

            throw new Exception($"Connectitude API error: {response.StatusCode}");
        }

        return content;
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

    private HttpRequestMessage CreateRequest(HttpMethod method, string url, string apiKey, string apiSecret)
    {
        var request = new HttpRequestMessage(method, url);

        request.Headers.Add("apikey", apiKey);
        request.Headers.Add("apisecret", apiSecret);
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        return request;
    }

    private void EnsureJsonResponse(HttpResponseMessage response, string content)
    {
        if (response.Content.Headers.ContentType?.MediaType == "text/html" ||
            content.Trim().StartsWith("<!doctype html", StringComparison.OrdinalIgnoreCase))
        {
            _logger.LogError("API returned HTML instead of JSON.");
            throw new Exception("Received HTML from API. Authentication or permission issue.");
        }
    }
}
