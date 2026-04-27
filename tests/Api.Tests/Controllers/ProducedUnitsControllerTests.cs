using Api.Controllers;
using Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;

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

    private static ProducedUnitsController CreateController()
    {
        var httpClient = new HttpClient(new StubHttpMessageHandler());
        var connectitude = new ConnectitudeApiService(httpClient, NullLogger<ConnectitudeApiService>.Instance);
        var calculations = new CalculationService(NullLogger<CalculationService>.Instance);

        return new ProducedUnitsController(
            connectitude,
            calculations,
            NullLogger<ProducedUnitsController>.Instance);
    }

    private sealed class StubHttpMessageHandler : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK)
            {
                Content = new StringContent("[]")
            });
    }
}
