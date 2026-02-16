using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MachinesController : ControllerBase
{
    private readonly HttpClient _httpClient;
    private readonly ILogger<MachinesController> _logger;
    private static readonly string BaseUrl = Environment.GetEnvironmentVariable("API_BASE_URL")
        ?? "https://portal.connectitude.com/api/v1";
    public MachinesController(IHttpClientFactory httpClientFactory, ILogger<MachinesController> logger)
    {
        _httpClient = httpClientFactory.CreateClient();
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetMachines()
    {
        var apiKey = Environment.GetEnvironmentVariable("API_KEY");
        var apiSecret = Environment.GetEnvironmentVariable("API_SECRET");

        if (string.IsNullOrEmpty(apiKey) || string.IsNullOrEmpty(apiSecret))
        {
            _logger.LogError("API_KEY or API_SECRET not found in environment variables");
            return Problem("API credentials not configured", statusCode: 500);
        }

        try
        {
            var request = new HttpRequestMessage(HttpMethod.Get, $"{BaseUrl}/machines");
            request.Headers.Add("apikey", apiKey);
            request.Headers.Add("apisecret", apiSecret);

            var response = await _httpClient.SendAsync(request);
            var content = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Connectitude API error: HTTP {StatusCode}", response.StatusCode);
                return Problem($"Connectitude API error: {response.StatusCode}", statusCode: (int)response.StatusCode);
            }

            _logger.LogInformation("Successfully fetched machines from Connectitude API");
            return Content(content, "application/json");
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "Error calling Connectitude API");
            return Problem($"Error: {ex.Message}", statusCode: 500);
        }
    }
}
