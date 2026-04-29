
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

namespace Api.Tests.Controllers
{
    public class RoomControllerTests : IDisposable
    {
        private readonly CBoardsContext _context;
        private readonly SqliteConnection _connection;

        public RoomControllerTests()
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

        private RoomController CreateController()
        {
            return new RoomController(_context);
        }

        private static Company CreateTestCompany(int id, string name = "Test Company")
        {
            return new Company { Id = id, Name = name };
        }

        private static Facility CreateTestFacility(int id, int companyId, string name = "Test Facility")
        {
            return new Facility { Id = id, Name = name, CompanyId = companyId };
        }

        private static Room CreateTestRoom(int id, int facilityId, string name = "Test Room")
        {
            return new Room { Id = id, Name = name, FacilityId = facilityId };
        }

        /// <summary>
        /// Validates that GetAll returns all rooms from the database.
        /// </summary>
        [Fact]
        public async Task GetAll_ShouldReturnAllRooms()
        {
            // Arrange
            var company = CreateTestCompany(1);
            var facility = CreateTestFacility(1, company.Id);
            await _context.Companies.AddAsync(company);
            await _context.Facilities.AddAsync(facility);
            await _context.SaveChangesAsync();

            var rooms = new List<Room>
            {
                CreateTestRoom(1, facility.Id, "Room A"),
                CreateTestRoom(2, facility.Id, "Room B")
            };
            await _context.Rooms.AddRangeAsync(rooms);
            await _context.SaveChangesAsync();
            var controller = CreateController();

            // Act
            var result = await controller.GetAll();

            // Assert
            var actionResult = Assert.IsType<ActionResult<IEnumerable<Room>>>(result);
            var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
            var returnedRooms = Assert.IsAssignableFrom<IEnumerable<Room>>(okResult.Value);
            Assert.Equal(2, returnedRooms.Count());
        }

        /// <summary>
        /// Validates that GetById returns a room when it exists.
        /// </summary>
        [Fact]
        public async Task GetById_ShouldReturnRoom_WhenRoomExists()
        {
            // Arrange
            var company = CreateTestCompany(1);
            var facility = CreateTestFacility(1, company.Id);
            await _context.Companies.AddAsync(company);
            await _context.Facilities.AddAsync(facility);
            await _context.SaveChangesAsync();

            var testRoom = CreateTestRoom(1, facility.Id);
            await _context.Rooms.AddAsync(testRoom);
            await _context.SaveChangesAsync();
            var controller = CreateController();

            // Act
            var result = await controller.GetById(1);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Room>>(result);
            var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
            var room = Assert.IsType<Room>(okResult.Value);
            Assert.Equal(1, room.Id);
        }

        /// <summary>
        /// Validates that Create successfully adds a new room to the database.
        /// </summary>
        [Fact]
        public async Task Create_ShouldCreateRoom()
        {
            // Arrange
            var company = CreateTestCompany(1);
            var facility = CreateTestFacility(1, company.Id);
            await _context.Companies.AddAsync(company);
            await _context.Facilities.AddAsync(facility);
            await _context.SaveChangesAsync();

            var controller = CreateController();
            var newRoom = new Room { Name = "New Room", FacilityId = facility.Id };

            // Act
            var result = await controller.Create(newRoom);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Room>>(result);
            var createdAtActionResult = Assert.IsType<CreatedAtActionResult>(actionResult.Result);
            var room = Assert.IsType<Room>(createdAtActionResult.Value);
            Assert.Equal("New Room", room.Name);
            Assert.Equal(1, await _context.Rooms.CountAsync());
        }

        /// <summary>
        /// Validates that Delete successfully removes a room from the database.
        /// </summary>
        [Fact]
        public async Task Delete_ShouldDeleteRoom()
        {
            // Arrange
            var company = CreateTestCompany(1);
            var facility = CreateTestFacility(1, company.Id);
            await _context.Companies.AddAsync(company);
            await _context.Facilities.AddAsync(facility);
            await _context.SaveChangesAsync();

            var testRoom = CreateTestRoom(1, facility.Id);
            await _context.Rooms.AddAsync(testRoom);
            await _context.SaveChangesAsync();
            var controller = CreateController();

            // Act
            var result = await controller.Delete(1);

            // Assert
            Assert.IsType<NoContentResult>(result);
            Assert.Equal(0, await _context.Rooms.CountAsync());
        }

        /// <summary>
        /// Validates that Create returns BadRequest when FacilityId is missing.
        /// </summary>
        [Fact]
        public async Task Create_ShouldReturnBadRequest_WhenFacilityIdIsMissing()
        {
            // Arrange
            var controller = CreateController();
            var roomWithoutFacility = new Room { Name = "Room", FacilityId = 0 };

            // Act
            var result = await controller.Create(roomWithoutFacility);

            // Assert
            var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
            Assert.NotNull(badRequest.Value);
        }

        /// <summary>
        /// Validates that Create returns BadRequest when referenced Facility does not exist.
        /// </summary>
        [Fact]
        public async Task Create_ShouldReturnBadRequest_WhenFacilityDoesNotExist()
        {
            // Arrange
            var controller = CreateController();
            var room = new Room { Name = "Room", FacilityId = 99 };

            // Act
            var result = await controller.Create(room);

            // Assert
            var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
            Assert.NotNull(badRequest.Value);
        }

        /// <summary>
        /// Validates that GetById returns NotFound when room does not exist.
        /// </summary>
        [Fact]
        public async Task GetById_ShouldReturnNotFound_WhenRoomDoesNotExist()
        {
            // Arrange
            var controller = CreateController();

            // Act
            var result = await controller.GetById(99);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Room>>(result);
            Assert.IsType<NotFoundResult>(actionResult.Result);
        }

        /// <summary>
        /// Validates that Delete returns NotFound when room does not exist.
        /// </summary>
        [Fact]
        public async Task Delete_ShouldReturnNotFound_WhenRoomDoesNotExist()
        {
            // Arrange
            var controller = CreateController();

            // Act
            var result = await controller.Delete(99);

            // Assert
            Assert.IsType<NotFoundResult>(result);
        }
    }
}
