using Microsoft.AspNetCore.Mvc;
using Api.Services;

namespace Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MachinesController : ControllerBase
{
    private readonly ConnectitudeApiService _connectitudeService;
    private readonly ILogger<MachinesController> _logger;
    private static readonly string BaseUrl = Environment.GetEnvironmentVariable("API_BASE_URL")
        ?? "https://portal.connectitude.com/api/v1";
    public MachinesController(
        ConnectitudeApiService connectitudeService, 
        ILogger<MachinesController> logger)
    {
        _connectitudeService = connectitudeService;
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

            var valueUrl =
                $"{BaseUrl}/machines";
            var content = await _connectitudeService
                .MakeApiReqest(apiKey, apiSecret, valueUrl);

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
