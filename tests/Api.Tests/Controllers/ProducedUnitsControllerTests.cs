using Api.Controllers;
using Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;

[Collection("EnvVarTests")]
public class ProducedUnitsControllerTests
{
    [Fact]
    public async Task GetProducedUnits_ReturnsBadRequest_WhenNodeIdMissing()
    {
        var controller = CreateController();

        var result = await controller.GetProducedUnits("", 0);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal("nodeid is required", badRequest.Value);
    }

    [Fact]
    public async Task GetProducedUnits_ReturnsBadRequest_WhenDaysAgoIsNegative()
    {
        var controller = CreateController();

        var result = await controller.GetProducedUnits("18555", -1);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal("daysago must be 0 or greater", badRequest.Value);
    }

    [Fact]
    public async Task GetProducedUnits_ReturnsProblem_WhenCredentialsMissing()
    {
        using var env = new EnvVarScope(("API_KEY", null), ("API_SECRET", null));
        var controller = CreateController();

        var result = await controller.GetProducedUnits("18555", 0);

        var problem = Assert.IsType<ObjectResult>(result);
        Assert.Equal(500, problem.StatusCode);
    }

    [Fact]
    public async Task GetProducedUnits_ReturnsZero_WhenTagNotFound()
    {
        using var env = new EnvVarScope(("API_KEY", "key"), ("API_SECRET", "secret"));
        var controller = CreateController(new StubHttpMessageHandler(includeProducedTag: false));

        var result = await controller.GetProducedUnits("18555", 0);

        var ok = Assert.IsType<OkObjectResult>(result);
        var value = ok.Value!.GetType().GetProperty("producedUnits")?.GetValue(ok.Value);
        Assert.Equal(0L, Convert.ToInt64(value));
    }

    [Fact]
    public async Task GetProducedUnits_ReturnsCalculatedUnits_WhenTagAndValuesExist()
    {
        using var env = new EnvVarScope(("API_KEY", "key"), ("API_SECRET", "secret"));
        var controller = CreateController(new StubHttpMessageHandler(includeProducedTag: true));

        var result = await controller.GetProducedUnits("18555", 0);

        var ok = Assert.IsType<OkObjectResult>(result);
        var value = ok.Value!.GetType().GetProperty("producedUnits")?.GetValue(ok.Value);
        Assert.Equal(10L, Convert.ToInt64(value));
    }

    private static ProducedUnitsController CreateController(HttpMessageHandler? handler = null)
    {
        var httpClient = new HttpClient(handler ?? new StubHttpMessageHandler(includeProducedTag: true));
        var connectitude = new ConnectitudeApiService(httpClient, NullLogger<ConnectitudeApiService>.Instance);
        var calculations = new CalculationService(NullLogger<CalculationService>.Instance);

        return new ProducedUnitsController(
            connectitude,
            calculations,
            NullLogger<ProducedUnitsController>.Instance);
    }

    private sealed class StubHttpMessageHandler : HttpMessageHandler
    {
        private readonly bool _includeProducedTag;

        public StubHttpMessageHandler(bool includeProducedTag)
        {
            _includeProducedTag = includeProducedTag;
        }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var url = request.RequestUri!.ToString();

            if (url.Contains("/tags?", StringComparison.OrdinalIgnoreCase))
            {
                var payload = _includeProducedTag
                    ? "[{ \"id\": \"pu\", \"name\": \"Produced Units\" }]"
                    : "[]";

                return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK)
                {
                    Content = new StringContent(payload)
                });
            }

            if (url.Contains("/values?", StringComparison.OrdinalIgnoreCase))
            {
                var values = """
                [
                  {
                    "values": [
                      [1704067200000, 100],
                      [1704070800000, 110]
                    ]
                  }
                ]
                """;

                return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK)
                {
                    Content = new StringContent(values)
                });
            }

            return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.NotFound)
            {
                Content = new StringContent("[]")
            });
        }
    }

    private sealed class EnvVarScope : IDisposable
    {
        private readonly Dictionary<string, string?> _previous = new();

        public EnvVarScope(params (string key, string? value)[] updates)
        {
            foreach (var (key, value) in updates)
            {
                _previous[key] = Environment.GetEnvironmentVariable(key);
                Environment.SetEnvironmentVariable(key, value);
            }
        }

        public void Dispose()
        {
            foreach (var kv in _previous)
            {
                Environment.SetEnvironmentVariable(kv.Key, kv.Value);
            }
        }
    }
}
