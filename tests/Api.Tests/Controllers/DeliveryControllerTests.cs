using System.Text;
using System.Text.Json;
using Api.Controllers;
using Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;

[Collection("EnvVarTests")]
public class DeliveryControllerTests
{
    [Fact]
    public async Task GetDelivery_ReturnsBadRequest_WhenNodeIdMissing()
    {
        var controller = CreateController(new DeliveryHttpHandler(includeProducedTag: true, includeMaxSpeedTag: true));

        var result = await controller.GetDelivery("", new DateTime(2024, 1, 1));

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal("nodeid is required", badRequest.Value);
    }

    [Fact]
    public async Task GetDelivery_ReturnsProblem_WhenCredentialsMissing()
    {
        using var env = new EnvVarScope(("API_KEY", null), ("API_SECRET", null));
        var controller = CreateController(new DeliveryHttpHandler(includeProducedTag: true, includeMaxSpeedTag: true));

        var result = await controller.GetDelivery("18555", new DateTime(2024, 1, 1));

        var problem = Assert.IsType<ObjectResult>(result);
        Assert.Equal(500, problem.StatusCode);
    }

    [Fact]
    public async Task GetDelivery_ReturnsTagNotFound_WhenProducedUnitsTagMissing()
    {
        using var env = new EnvVarScope(("API_KEY", "key"), ("API_SECRET", "secret"));
        var controller = CreateController(new DeliveryHttpHandler(includeProducedTag: false, includeMaxSpeedTag: true));

        var result = await controller.GetDelivery("18555", new DateTime(2024, 1, 1));

        var ok = Assert.IsType<OkObjectResult>(result);
        var message = ok.Value!.GetType().GetProperty("message")?.GetValue(ok.Value)?.ToString();
        Assert.Equal("Tag not found", message);
    }

    [Fact]
    public async Task GetDelivery_ReturnsDeliveryJson_WhenTagsExist()
    {
        using var env = new EnvVarScope(("API_KEY", "key"), ("API_SECRET", "secret"));
        var controller = CreateController(new DeliveryHttpHandler(includeProducedTag: true, includeMaxSpeedTag: true));

        var result = await controller.GetDelivery("18555", new DateTime(2024, 1, 1));

        var ok = Assert.IsType<OkObjectResult>(result);
        var json = Assert.IsType<string>(ok.Value);

        var dict = JsonSerializer.Deserialize<Dictionary<string, double>>(json);
        Assert.NotNull(dict);
        Assert.NotEmpty(dict!);
    }

    private static DeliveryController CreateController(HttpMessageHandler handler)
    {
        var httpClient = new HttpClient(handler);
        var connectitude = new ConnectitudeApiService(httpClient, NullLogger<ConnectitudeApiService>.Instance);
        var calculations = new CalculationService(NullLogger<CalculationService>.Instance);

        return new DeliveryController(connectitude, calculations, NullLogger<DeliveryController>.Instance);
    }

    private sealed class DeliveryHttpHandler : HttpMessageHandler
    {
        private readonly bool _includeProducedTag;
        private readonly bool _includeMaxSpeedTag;

        public DeliveryHttpHandler(bool includeProducedTag, bool includeMaxSpeedTag)
        {
            _includeProducedTag = includeProducedTag;
            _includeMaxSpeedTag = includeMaxSpeedTag;
        }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var url = request.RequestUri!.ToString();

            if (url.Contains("/tags?", StringComparison.OrdinalIgnoreCase))
            {
                var tags = new List<string>();
                if (_includeProducedTag) tags.Add("{ \"id\": \"pu\", \"name\": \"Produced Units\" }");
                if (_includeMaxSpeedTag) tags.Add("{ \"id\": \"ms\", \"name\": \"Max Speed\" }");
                var payload = "[" + string.Join(",", tags) + "]";

                return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK)
                {
                    Content = new StringContent(payload, Encoding.UTF8, "application/json")
                });
            }

            if (url.Contains("/values?", StringComparison.OrdinalIgnoreCase) && url.Contains("tagId=pu", StringComparison.OrdinalIgnoreCase))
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

            if (url.Contains("/values?", StringComparison.OrdinalIgnoreCase) && url.Contains("tagId=ms", StringComparison.OrdinalIgnoreCase))
            {
                var maxSpeedJson = """
                [
                  {
                    "values": [
                      [1704067200000, 1],
                      [1704070800000, 1]
                    ]
                  }
                ]
                """;
                return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK)
                {
                    Content = new StringContent(maxSpeedJson, Encoding.UTF8, "application/json")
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
