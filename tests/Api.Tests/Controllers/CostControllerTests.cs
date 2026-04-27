using System.Text;
using System.Text.Json;
using Api.Controllers;
using Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;

[Collection("EnvVarTests")]
public class CostControllerTests
{
    [Fact]
    public async Task GetCostStatus_ReturnsProblem_WhenCredentialsMissing()
    {
        using var env = new EnvVarScope(("API_KEY", null), ("API_SECRET", null));
        var controller = CreateController(new CostHttpHandler());

        var result = await controller.GetCostStatus(new DateTime(2024, 1, 10));

        var problem = Assert.IsType<ObjectResult>(result);
        Assert.Equal(500, problem.StatusCode);
    }

    [Fact]
    public async Task GetCostStatus_ReturnsDailyCostJson_WhenEventsExist()
    {
        using var env = new EnvVarScope(("API_KEY", "key"), ("API_SECRET", "secret"));
        var controller = CreateController(new CostHttpHandler());

        var result = await controller.GetCostStatus(new DateTime(2024, 1, 1));

        var ok = Assert.IsType<OkObjectResult>(result);
        var json = Assert.IsType<string>(ok.Value);

        var dict = JsonSerializer.Deserialize<Dictionary<string, decimal>>(json);
        Assert.NotNull(dict);
        Assert.NotEmpty(dict!);
        Assert.Contains(dict!, kv => kv.Value == 100m);
    }

    private static CostController CreateController(HttpMessageHandler handler)
    {
        var httpClient = new HttpClient(handler);
        var connectitude = new ConnectitudeApiService(httpClient, NullLogger<ConnectitudeApiService>.Instance);
        var calculations = new CalculationService(NullLogger<CalculationService>.Instance);

        return new CostController(connectitude, calculations, NullLogger<CostController>.Instance);
    }

    private sealed class CostHttpHandler : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var url = request.RequestUri!.ToString();
            if (url.Contains("/events?type=Waste", StringComparison.OrdinalIgnoreCase))
            {
                var json = """
                [
                  {
                    "events": [
                      { "createdTime": "2024-01-01T08:00:00Z", "value": "1000" }
                    ],
                    "nodeId": 1
                  }
                ]
                """;
                return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK)
                {
                    Content = new StringContent(json, Encoding.UTF8, "application/json")
                });
            }

            return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.NotFound)
            {
                Content = new StringContent("{}")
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
