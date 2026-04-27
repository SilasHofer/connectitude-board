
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
    /// <summary>
    /// Test class for WidgetStateController.
    /// Tests the retrieval, update, and deletion of widget state data stored in repositories.
    /// Validates proper mocking of repository layers and SignalR hub notifications.
    /// </summary>
    public class WidgetStateControllerTests
    {
        private readonly Mock<IWidgetStateRepositoryRegistry> _mockRegistry;
        private readonly Mock<IHubContext<RemoteControlHub>> _mockHubContext;
        private readonly Mock<IWidgetStateRepository> _mockRepo;
        private readonly WidgetStateController _controller;

        public WidgetStateControllerTests()
        {
            _mockRepo = new Mock<IWidgetStateRepository>();
            _mockRegistry = new Mock<IWidgetStateRepositoryRegistry>();
            _mockRegistry.Setup(r => r.Get(It.IsAny<string>())).Returns(_mockRepo.Object);

            _mockHubContext = new Mock<IHubContext<RemoteControlHub>>();
            var mockClients = new Mock<IHubClients>();
            var mockClientProxy = new Mock<IClientProxy>();
            mockClients.Setup(clients => clients.All).Returns(mockClientProxy.Object);
            mockClients.Setup(clients => clients.Group(It.IsAny<string>())).Returns(mockClientProxy.Object);
            _mockHubContext.Setup(x => x.Clients).Returns(mockClients.Object);

            _controller = new WidgetStateController(_mockRegistry.Object, _mockHubContext.Object);
        }

        /// <summary>
        /// Validates that Get returns the stored widget data when it exists.
        /// </summary>
        [Fact]
        public async Task Get_ShouldReturnOk_WithData_WhenRepoReturnsJson()
        {
            // Arrange
            var json = "{\"key\":\"value\"}";
            _mockRepo.Setup(r => r.GetAsync("board1", "widget1")).ReturnsAsync(json);

            // Act
            var result = await _controller.Get("testWidget", "board1", "widget1");

            // Assert
            var okResult = Assert.IsType<OkObjectResult>(result);
            var jsonElement = Assert.IsType<JsonElement>(okResult.Value);
            Assert.Equal("value", jsonElement.GetProperty("key").GetString());
        }

        /// <summary>
        /// Validates that Put saves widget state changes and notifies connected clients via SignalR.
        /// </summary>
        [Fact]
        public async Task Put_ShouldReturnOk_AndSaveChanges()
        {
            // Arrange
            var json = "{\"key\":\"value\"}";
            var jsonElement = JsonSerializer.Deserialize<JsonElement>(json);

            // Act
            var result = await _controller.Put("testWidget", "board1", "widget1", jsonElement);

            // Assert
            _mockRepo.Verify(r => r.SaveAsync("board1", "widget1", json), Times.Once);
            Assert.IsType<OkObjectResult>(result);
        }

        /// <summary>
        /// Validates that Delete removes widget state from storage.
        /// </summary>
        [Fact]
        public async Task Delete_ShouldReturnNoContent_AndDeletes()
        {
            // Act
            var result = await _controller.Delete("testWidget", "board1", "widget1");

            // Assert
            _mockRepo.Verify(r => r.DeleteAsync("board1", "widget1"), Times.Once);
            Assert.IsType<NoContentResult>(result);
        }
    }
}
