using System.Text;
using Api.Controllers;
using Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;

[Collection("EnvVarTests")]
public class MachinesControllerTests
{
    [Fact]
    public async Task GetMachines_ReturnsProblem_WhenCredentialsMissing()
    {
        using var env = new EnvVarScope(("API_KEY", null), ("API_SECRET", null));
        var controller = CreateController(new MachinesHttpHandler());

        var result = await controller.GetMachines();

        var problem = Assert.IsType<ObjectResult>(result);
        Assert.Equal(500, problem.StatusCode);
    }

    [Fact]
    public async Task GetMachines_ReturnsJsonContent_WhenApiCallSucceeds()
    {
        using var env = new EnvVarScope(("API_KEY", "key"), ("API_SECRET", "secret"));
        var controller = CreateController(new MachinesHttpHandler());

        var result = await controller.GetMachines();

        var content = Assert.IsType<ContentResult>(result);
        Assert.Equal("application/json", content.ContentType);
        Assert.Equal("[{\"id\":1,\"name\":\"Machine-1\"}]", content.Content);
    }

    private static MachinesController CreateController(HttpMessageHandler handler)
    {
        var httpClient = new HttpClient(handler);
        var connectitude = new ConnectitudeApiService(httpClient, NullLogger<ConnectitudeApiService>.Instance);

        return new MachinesController(connectitude, NullLogger<MachinesController>.Instance);
    }

    private sealed class MachinesHttpHandler : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var url = request.RequestUri!.ToString();
            if (url.EndsWith("/machines", StringComparison.OrdinalIgnoreCase))
            {
                return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK)
                {
                    Content = new StringContent("[{\"id\":1,\"name\":\"Machine-1\"}]", Encoding.UTF8, "application/json")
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
