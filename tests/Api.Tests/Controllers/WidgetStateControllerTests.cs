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
        private readonly Mock<IHubContext<RemoteControlHub>> _mockHubContext;
        private readonly WidgetStateController _controller;

        public WidgetStateControllerTests()
        {
            _mockRepo = new Mock<IWidgetStateRepository>();

            var registry = new TestRegistry(_mockRepo.Object);

            _mockHubContext = new Mock<IHubContext<RemoteControlHub>>();
            var mockClients = new Mock<IHubClients>();
            var mockClientProxy = new Mock<IClientProxy>();

            mockClients.Setup(c => c.All).Returns(mockClientProxy.Object);
            mockClients.Setup(c => c.Group(It.IsAny<string>())).Returns(mockClientProxy.Object);

            _mockHubContext.Setup(x => x.Clients).Returns(mockClients.Object);

            _controller = new WidgetStateController(registry, _mockHubContext.Object);
        }

        [Fact]
        public async Task Get_ShouldReturnOk_WithData()
        {
            var json = "{\"key\":\"value\"}";
            _mockRepo.Setup(r => r.GetAsync("board1", "widget1"))
                     .ReturnsAsync(json);

            var result = await _controller.Get("anything", "board1", "widget1");

            var ok = Assert.IsType<OkObjectResult>(result);
            var data = Assert.IsType<JsonElement>(ok.Value);

            Assert.Equal("value", data.GetProperty("key").GetString());
        }

        [Fact]
        public async Task Put_ShouldSave_AndReturnOk()
        {
            var json = "{\"key\":\"value\"}";
            var body = JsonSerializer.Deserialize<JsonElement>(json);

            var result = await _controller.Put("anything", "board1", "widget1", body);

            _mockRepo.Verify(r => r.SaveAsync("board1", "widget1", json), Times.Once);

            Assert.IsType<OkObjectResult>(result);
        }

        [Fact]
        public async Task Delete_ShouldCallDelete_AndReturnNoContent()
        {
            var result = await _controller.Delete("anything", "board1", "widget1");

            _mockRepo.Verify(r => r.DeleteAsync("board1", "widget1"), Times.Once);

            Assert.IsType<NoContentResult>(result);
        }
    }
        class TestRegistry : WidgetStateRepositoryRegistry
    {
        private readonly IWidgetStateRepository _repo;

        public TestRegistry(IWidgetStateRepository repo)
            : base(null!)
        {
            _repo = repo;
        }

        public override IWidgetStateRepository? Get(string widgetType)
            => _repo;
    }
}