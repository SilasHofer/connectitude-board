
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
    public class FacilityControllerTests : IDisposable
    {
        private readonly CBoardsContext _context;
        private readonly SqliteConnection _connection;

        public FacilityControllerTests()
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

        private FacilityController CreateController()
        {
            return new FacilityController(_context);
        }

        private static Company CreateTestCompany(int id, string name = "Test Company")
        {
            return new Company { Id = id, Name = name };
        }

        private static Facility CreateTestFacility(int id, int companyId, string name = "Test Facility")
        {
            return new Facility { Id = id, Name = name, CompanyId = companyId };
        }

        /// <summary>
        /// Validates that GetAll returns all facilities from the database.
        /// </summary>
        [Fact]
        public async Task GetAll_ShouldReturnAllFacilities()
        {
            // Arrange
            var company = CreateTestCompany(1);
            await _context.Companies.AddAsync(company);
            await _context.SaveChangesAsync();

            var facilities = new List<Facility>
            {
                CreateTestFacility(1, company.Id, "Facility A"),
                CreateTestFacility(2, company.Id, "Facility B")
            };
            await _context.Facilities.AddRangeAsync(facilities);
            await _context.SaveChangesAsync();
            var controller = CreateController();

            // Act
            var result = await controller.GetAll();

            // Assert
            var actionResult = Assert.IsType<ActionResult<IEnumerable<Facility>>>(result);
            var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
            var returnedFacilities = Assert.IsAssignableFrom<IEnumerable<Facility>>(okResult.Value);
            Assert.Equal(2, returnedFacilities.Count());
        }

        /// <summary>
        /// Validates that GetById returns a facility when it exists.
        /// </summary>
        [Fact]
        public async Task GetById_ShouldReturnFacility_WhenFacilityExists()
        {
            // Arrange
            var company = CreateTestCompany(1);
            await _context.Companies.AddAsync(company);
            await _context.SaveChangesAsync();

            var testFacility = CreateTestFacility(1, company.Id);
            await _context.Facilities.AddAsync(testFacility);
            await _context.SaveChangesAsync();
            var controller = CreateController();

            // Act
            var result = await controller.GetById(1);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Facility>>(result);
            var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
            var facility = Assert.IsType<Facility>(okResult.Value);
            Assert.Equal(1, facility.Id);
        }

        /// <summary>
        /// Validates that Create successfully adds a new facility to the database.
        /// </summary>
        [Fact]
        public async Task Create_ShouldCreateFacility()
        {
            // Arrange
            var company = CreateTestCompany(1);
            await _context.Companies.AddAsync(company);
            await _context.SaveChangesAsync();

            var controller = CreateController();
            var newFacility = new Facility { Name = "New Facility", CompanyId = company.Id };

            // Act
            var result = await controller.Create(newFacility);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Facility>>(result);
            var createdAtActionResult = Assert.IsType<CreatedAtActionResult>(actionResult.Result);
            var facility = Assert.IsType<Facility>(createdAtActionResult.Value);
            Assert.Equal("New Facility", facility.Name);
            Assert.Equal(1, await _context.Facilities.CountAsync());
        }

        /// <summary>
        /// Validates that Delete successfully removes a facility from the database.
        /// </summary>
        [Fact]
        public async Task Delete_ShouldDeleteFacility()
        {
            // Arrange
            var company = CreateTestCompany(1);
            await _context.Companies.AddAsync(company);
            await _context.SaveChangesAsync();

            var testFacility = CreateTestFacility(1, company.Id);
            await _context.Facilities.AddAsync(testFacility);
            await _context.SaveChangesAsync();
            var controller = CreateController();

            // Act
            var result = await controller.Delete(1);

            // Assert
            Assert.IsType<NoContentResult>(result);
            Assert.Equal(0, await _context.Facilities.CountAsync());
        }

        /// <summary>
        /// Validates that GetAll returns an empty list when no facilities exist.
        /// </summary>
        [Fact]
        public async Task GetAll_ShouldReturnEmptyList_WhenNoFacilitiesExist()
        {
            // Arrange
            var controller = CreateController();

            // Act
            var result = await controller.GetAll();

            // Assert
            var actionResult = Assert.IsType<ActionResult<IEnumerable<Facility>>>(result);
            var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
            var returnedFacilities = Assert.IsAssignableFrom<IEnumerable<Facility>>(okResult.Value);
            Assert.Empty(returnedFacilities);
        }

        /// <summary>
        /// Validates that GetById returns NotFound when facility does not exist.
        /// </summary>
        [Fact]
        public async Task GetById_ShouldReturnNotFound_WhenFacilityDoesNotExist()
        {
            // Arrange
            var controller = CreateController();

            // Act
            var result = await controller.GetById(99);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Facility>>(result);
            Assert.IsType<NotFoundResult>(actionResult.Result);
        }

        /// <summary>
        /// Validates that Create detects duplicate facility names within the same company.
        /// </summary>
        [Fact]
        public async Task Create_ShouldReturnConflict_WhenFacilityNameAlreadyExistsInCompany()
        {
            // Arrange
            var company = CreateTestCompany(1);
            await _context.Companies.AddAsync(company);
            await _context.SaveChangesAsync();

            var facility = CreateTestFacility(1, company.Id, "Duplicate Facility");
            await _context.Facilities.AddAsync(facility);
            await _context.SaveChangesAsync();

            var controller = CreateController();
            var duplicateFacility = new Facility { Name = "Duplicate Facility", CompanyId = company.Id };

            // Act
            var result = await controller.Create(duplicateFacility);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Facility>>(result);
            Assert.IsType<ConflictObjectResult>(actionResult.Result);
        }

        /// <summary>
        /// Validates that Delete returns NotFound when attempting to delete non-existent facility.
        /// </summary>
        [Fact]
        public async Task Delete_ShouldReturnNotFound_WhenFacilityDoesNotExist()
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
