using Api.Controllers;
using Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;

public class RemoteControlControllerTests
{
    [Fact]
    public void GetSession_ReturnsNotFound_WhenSessionDoesNotExist()
    {
        var controller = CreateController();

        var result = controller.GetSession("missing");

        Assert.IsType<NotFoundResult>(result);
    }

    [Fact]
    public void CreateSession_UsesConfiguredPublicUrl_ForControllerUrl()
    {
        var controller = CreateController(new Dictionary<string, string?>
        {
            ["REMOTE_CONTROL_PUBLIC_URL"] = "https://example.test"
        });

        var result = controller.CreateSession();

        var ok = Assert.IsType<OkObjectResult>(result);
        var url = ok.Value!.GetType().GetProperty("controllerUrl")!.GetValue(ok.Value)?.ToString();

        Assert.NotNull(url);
        Assert.StartsWith("https://example.test/remote/", url, StringComparison.Ordinal);
    }

    [Fact]
    public async Task GetConfig_ReturnsConfiguredPublicUrl()
    {
        var controller = CreateController(new Dictionary<string, string?>
        {
            ["RemoteControl:PublicUrl"] = "https://public.example"
        });

        var result = await controller.GetConfig();

        var ok = Assert.IsType<OkObjectResult>(result);
        var publicUrl = ok.Value!.GetType().GetProperty("publicUrl")!.GetValue(ok.Value)?.ToString();
        var hubEndpoint = ok.Value!.GetType().GetProperty("hubEndpoint")!.GetValue(ok.Value)?.ToString();

        Assert.Equal("https://public.example", publicUrl);
        Assert.Equal("/api/remote-control-hub", hubEndpoint);
    }

    private static RemoteControlController CreateController(IDictionary<string, string?>? config = null)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(config ?? new Dictionary<string, string?>())
            .Build();

        return new RemoteControlController(
            new RemoteControlSessionService(),
            configuration,
            new NgrokService(NullLogger<NgrokService>.Instance));
    }
}
