
using api.Controllers;
using Api.Data;
using Api.Hubs;
using Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Moq;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;
using static api.Controllers.LayoutController;

namespace Api.Tests.Controllers
{
    /// <summary>
    /// Test class for LayoutController.
    /// Tests the retrieval and management of layout configurations with their associated widgets.
    /// </summary>
    public class LayoutControllerTests : IDisposable
    {
        private readonly CBoardsContext _context;
        private readonly SqliteConnection _connection;
        private readonly Mock<IHubContext<RemoteControlHub>> _mockHubContext;

        public LayoutControllerTests()
        {
            _connection = new SqliteConnection("DataSource=:memory:");
            _connection.Open();

            var options = new DbContextOptionsBuilder<CBoardsContext>()
                .UseSqlite(_connection)
                .Options;

            _context = new CBoardsContext(options);
            _context.Database.EnsureCreated();

            _mockHubContext = new Mock<IHubContext<RemoteControlHub>>();
            var mockClients = new Mock<IHubClients>();
            var mockClientProxy = new Mock<IClientProxy>();
            mockClients.Setup(clients => clients.All).Returns(mockClientProxy.Object);
            _mockHubContext.Setup(x => x.Clients).Returns(mockClients.Object);
        }

        public void Dispose()
        {
            _context.Dispose();
            _connection.Dispose();
        }

        private LayoutController CreateController()
        {
            return new LayoutController(_context, _mockHubContext.Object);
        }

        /// <summary>
        /// Validates that GetAll returns all layouts from the database.
        /// </summary>
        [Fact]
        public async Task GetAll_ShouldReturnAllLayouts()
        {
            // Arrange
            var layouts = new List<Layout>
            {
                new Layout { Id = 1, Name = "Layout A", DisplayName = "Layout A" },
                new Layout { Id = 2, Name = "Layout B", DisplayName = "Layout B" }
            };
            await _context.Layouts.AddRangeAsync(layouts);
            await _context.SaveChangesAsync();
            var controller = CreateController();

            // Act
            var result = await controller.GetAll();

            // Assert
            var actionResult = Assert.IsType<ActionResult<IEnumerable<LayoutDto>>>(result);
            var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
            var returnedLayouts = Assert.IsAssignableFrom<IEnumerable<LayoutDto>>(okResult.Value);
            Assert.Equal(2, returnedLayouts.Count());
        }

        /// <summary>
        /// Validates that GetByName returns a layout when it exists by name.
        /// </summary>
        [Fact]
        public async Task GetByName_ShouldReturnLayout_WhenLayoutExists()
        {
            // Arrange
            var testLayout = new Layout { Id = 1, Name = "Test Layout", DisplayName = "Test Layout" };
            await _context.Layouts.AddAsync(testLayout);
            await _context.SaveChangesAsync();
            var controller = CreateController();

            // Act
            var result = await controller.GetByName("Test Layout");

            // Assert
            var actionResult = Assert.IsType<ActionResult<LayoutDto>>(result);
            var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
            var layout = Assert.IsType<LayoutDto>(okResult.Value);
            Assert.Equal("Test Layout", layout.Name);
        }
    }
}
