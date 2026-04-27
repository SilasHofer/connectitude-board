
using api.Controllers;
using Api.Data;
using Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;
using static api.Controllers.NavigationController;

namespace Api.Tests.Controllers
{
    /// <summary>
    /// Test class for NavigationController.
    /// Tests the hierarchical navigation tree generation that shows Facilities -> Rooms -> Boards -> Layouts structure.
    /// </summary>
    public class NavigationControllerTests : IDisposable
    {
        private readonly CBoardsContext _context;
        private readonly SqliteConnection _connection;

        public NavigationControllerTests()
        {
            _connection = new SqliteConnection("DataSource=:memory:");
            _connection.Open();

            var options = new DbContextOptionsBuilder<CBoardsContext>()
                .UseSqlite(_connection)
                .Options;

            _context = new CBoardsContext(options);
            _context.Database.EnsureCreated();
        }

        public void Dispose()
        {
            _context.Dispose();
            _connection.Dispose();
        }

        private NavigationController CreateController()
        {
            return new NavigationController(_context);
        }

        /// <summary>
        /// Validates that GetTree returns correctly structured hierarchical navigation data.
        /// Tests that the tree properly reflects the relationships: Company -> Facility -> Room -> Board -> Layout.
        /// </summary>
        [Fact]
        public async Task GetTree_ShouldReturnCorrectlyStructuredTree()
        {
            // Arrange
            var company = new Company { Id = 1, Name = "Test Company" };
            var facility = new Facility { Id = 1, Name = "Test Facility", Company = company };
            var room = new Room { Id = 1, Name = "Test Room", Facility = facility };
            var board = new Board { Id = 1, Name = "Test Board", RoomId = room.Id };
            var layout = new Layout { Id = 1, Name = "Test Layout", DisplayName = "Test Layout", Boards = new List<Board> { board } };

            await _context.Companies.AddAsync(company);
            await _context.Facilities.AddAsync(facility);
            await _context.Rooms.AddAsync(room);
            await _context.Boards.AddAsync(board);
            await _context.Layouts.AddAsync(layout);
            await _context.SaveChangesAsync();

            var controller = CreateController();

            // Act
            var result = await controller.GetTree();

            // Assert
            var actionResult = Assert.IsType<ActionResult<NavigationTreeDto>>(result);
            var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
            var tree = Assert.IsType<NavigationTreeDto>(okResult.Value);

            Assert.Single(tree.Facilities);
            var facilityNode = tree.Facilities.First();
            Assert.Equal("Test Facility", facilityNode.Name);

            Assert.Single(facilityNode.Rooms);
            var roomNode = facilityNode.Rooms.First();
            Assert.Equal("Test Room", roomNode.Name);

            Assert.Single(roomNode.Boards);
            var boardNode = roomNode.Boards.First();
            Assert.Equal("Test Board", boardNode.Name);

            Assert.Single(boardNode.Layouts);
            var layoutNode = boardNode.Layouts.First();
            Assert.Equal("Test Layout", layoutNode.Name);
        }
    }
}
