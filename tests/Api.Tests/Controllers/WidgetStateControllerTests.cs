using Api.Controllers;
using Api.Hubs;
using Api.Repositories;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Moq;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace Api.Tests.Controllers
{
    public class WidgetStateControllerTests
    {
        private readonly Mock<IWidgetStateRepository> _mockRepo;
        private readonly Mock<IHubClients> _mockClients;
        private readonly Mock<IClientProxy> _mockClientProxy;
        private readonly Mock<IHubContext<RemoteControlHub>> _mockHubContext;
        private readonly WidgetStateController _controller;

        public WidgetStateControllerTests()
        {
            _mockRepo = new Mock<IWidgetStateRepository>();

            var registry = new TestRegistry(_mockRepo.Object);

            _mockClientProxy = new Mock<IClientProxy>();
            _mockClients = new Mock<IHubClients>();

            _mockClients.Setup(c => c.All).Returns(_mockClientProxy.Object);
            _mockClients.Setup(c => c.Group(It.IsAny<string>()))
                        .Returns(_mockClientProxy.Object);

            _mockHubContext = new Mock<IHubContext<RemoteControlHub>>();
            _mockHubContext.Setup(x => x.Clients).Returns(_mockClients.Object);

            _controller = new WidgetStateController(registry, _mockHubContext.Object);
        }

        // =========================
        // GET
        // =========================

        [Fact]
        public async Task Get_ShouldReturnOk_WithCorrectJsonValue()
        {
            var json = "{\"key\":\"value\"}";
            _mockRepo.Setup(r => r.GetAsync("board1", "widget1"))
                     .ReturnsAsync(json);

            var result = await _controller.Get("any", "board1", "widget1");

            var ok = Assert.IsType<OkObjectResult>(result);
            var data = Assert.IsType<JsonElement>(ok.Value);

            Assert.Equal("value", data.GetProperty("key").GetString());
        }

        [Fact]
        public async Task Get_ShouldReturnEmptyObject_WhenRepoReturnsNull()
        {
            _mockRepo.Setup(r => r.GetAsync("board1", "widget1"))
                    .ReturnsAsync((string?)null);

            var result = await _controller.Get("any", "board1", "widget1");

            var ok = Assert.IsType<OkObjectResult>(result);

            Assert.NotNull(ok.Value);

            var json = JsonSerializer.Serialize(ok.Value);

            Assert.Equal("{}", json);
        }

        [Fact]
        public async Task Get_ShouldReturnBadRequest_WhenWidgetTypeInvalid()
        {
            var badRegistry = new TestRegistry(null!); // force null repo

            var controller = new WidgetStateController(
                badRegistry,
                _mockHubContext.Object);

            var result = await controller.Get("invalid", "b1", "w1");

            var badRequest = Assert.IsType<BadRequestObjectResult>(result);
            Assert.Contains("Unknown widget type", badRequest.Value!.ToString());
        }

        // =========================
        // PUT
        // =========================

        [Fact]
        public async Task Put_ShouldPersistExactJsonString()
        {
            var json = "{\"key\":\"value\"}";
            var body = JsonSerializer.Deserialize<JsonElement>(json);

            await _controller.Put("any", "board1", "widget1", body);

            _mockRepo.Verify(r =>
                r.SaveAsync("board1", "widget1", json),
                Times.Once);
        }

        [Fact]
        public async Task Put_ShouldTriggerSignalRNotification()
        {
            var json = "{\"key\":\"value\"}";
            var body = JsonSerializer.Deserialize<JsonElement>(json);

            await _controller.Put("any", "board1", "widget1", body);

            _mockClientProxy.Verify(
                p => p.SendCoreAsync(
                    It.IsAny<string>(),
                    It.IsAny<object[]>(),
                    default),
                Times.AtLeastOnce);
        }

        // =========================
        // DELETE
        // =========================

        [Fact]
        public async Task Delete_ShouldCallRepositoryAndReturnNoContent()
        {
            var result = await _controller.Delete("any", "board1", "widget1");

            _mockRepo.Verify(r =>
                r.DeleteAsync("board1", "widget1"),
                Times.Once);

            Assert.IsType<NoContentResult>(result);
        }

        [Fact]
        public async Task Delete_ShouldReturnBadRequest_WhenRepoMissing()
        {
            var badRegistry = new TestRegistry(null!);

            var controller = new WidgetStateController(
                badRegistry,
                _mockHubContext.Object);

            var result = await controller.Delete("invalid", "b1", "w1");

            var badRequest = Assert.IsType<BadRequestObjectResult>(result);
            Assert.Contains("Unknown widget type", badRequest.Value!.ToString());
        }
    }

    // =========================
    // Test Registry
    // =========================
    class TestRegistry : WidgetStateRepositoryRegistry
    {
        private readonly IWidgetStateRepository? _repo;

        public TestRegistry(IWidgetStateRepository? repo)
            : base(null!)
        {
            _repo = repo;
        }

        public override IWidgetStateRepository? Get(string widgetType)
            => _repo;
    }
}