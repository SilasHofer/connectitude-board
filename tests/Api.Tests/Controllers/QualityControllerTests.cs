using System.Text;
using System.Text.Json;
using Api.Controllers;
using Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;

[Collection("EnvVarTests")]
public class QualityControllerTests
{
    [Fact]
    public async Task GetQuality_ReturnsBadRequest_WhenNodeIdMissing()
    {
        var controller = CreateController(new QualityHttpHandler(includeProducedTag: true));

        var result = await controller.GetQuality("", new DateTime(2024, 1, 1));

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal("nodeid is required", badRequest.Value);
    }

    [Fact]
    public async Task GetQuality_ReturnsTagNotFound_WhenProducedUnitsTagMissing()
    {
        using var env = new EnvVarScope(("API_KEY", "key"), ("API_SECRET", "secret"));
        var controller = CreateController(new QualityHttpHandler(includeProducedTag: false));

        var result = await controller.GetQuality("18555", new DateTime(2024, 1, 1));

        var ok = Assert.IsType<OkObjectResult>(result);
        var message = ok.Value!.GetType().GetProperty("message")?.GetValue(ok.Value)?.ToString();
        Assert.Equal("Tag not found", message);
    }

    [Fact]
    public async Task GetQuality_ReturnsQualityJson_WhenTagAndWasteDataExist()
    {
        using var env = new EnvVarScope(("API_KEY", "key"), ("API_SECRET", "secret"));
        var controller = CreateController(new QualityHttpHandler(includeProducedTag: true));

        var result = await controller.GetQuality("18555", new DateTime(2024, 1, 1));

        var ok = Assert.IsType<OkObjectResult>(result);
        var json = Assert.IsType<string>(ok.Value);

        var dict = JsonSerializer.Deserialize<Dictionary<string, double>>(json);
        Assert.NotNull(dict);
        Assert.NotEmpty(dict!);
    }

    private static QualityController CreateController(HttpMessageHandler handler)
    {
        var httpClient = new HttpClient(handler);
        var connectitude = new ConnectitudeApiService(httpClient, NullLogger<ConnectitudeApiService>.Instance);
        var calculations = new CalculationService(NullLogger<CalculationService>.Instance);

        return new QualityController(connectitude, calculations, NullLogger<QualityController>.Instance);
    }

    private sealed class QualityHttpHandler : HttpMessageHandler
    {
        private readonly bool _includeProducedTag;

        public QualityHttpHandler(bool includeProducedTag)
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
                    Content = new StringContent(payload, Encoding.UTF8, "application/json")
                });
            }

            if (url.Contains("/values?", StringComparison.OrdinalIgnoreCase))
            {
                var producedJson = """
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
                    Content = new StringContent(producedJson, Encoding.UTF8, "application/json")
                });
            }

            if (url.Contains("/events?type=Waste", StringComparison.OrdinalIgnoreCase))
            {
                var wasteJson = """
                [
                  {
                    "events": [
                      { "createdTime": "2024-01-01T09:00:00Z", "value": "2" }
                    ],
                    "nodeId": 1
                  }
                ]
                """;
                return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK)
                {
                    Content = new StringContent(wasteJson, Encoding.UTF8, "application/json")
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
