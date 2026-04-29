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
    public class CompanyControllerTests : IDisposable
    {
        private readonly CBoardsContext _context;
        private readonly SqliteConnection _connection;

        public CompanyControllerTests()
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

        private CompanyController CreateController()
        {
            return new CompanyController(_context);
        }

        private static Company CreateTestCompany(int id, string name = "Test Company")
        {
            return new Company { Id = id, Name = name };
        }

        /// <summary>
        /// Validates that GetAll returns all companies from the database.
        /// Tests the happy path for retrieving multiple companies.
        /// </summary>
        [Fact]
        public async Task GetAll_ShouldReturnAllCompanies()
        {
            // Arrange
            var companies = new List<Company>
            {
                CreateTestCompany(1, "Company A"),
                CreateTestCompany(2, "Company B")
            };
            await _context.Companies.AddRangeAsync(companies);
            await _context.SaveChangesAsync();
            var controller = CreateController();

            // Act
            var result = await controller.GetAll();

            // Assert
            var actionResult = Assert.IsType<ActionResult<IEnumerable<Company>>>(result);
            var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
            var returnedCompanies = Assert.IsAssignableFrom<IEnumerable<Company>>(okResult.Value);
            Assert.Equal(2, returnedCompanies.Count());
        }

        /// <summary>
        /// Validates that GetById returns a company when it exists.
        /// </summary>
        [Fact]
        public async Task GetById_ShouldReturnCompany_WhenCompanyExists()
        {
            // Arrange
            var testCompany = CreateTestCompany(1);
            await _context.Companies.AddAsync(testCompany);
            await _context.SaveChangesAsync();
            var controller = CreateController();

            // Act
            var result = await controller.GetById(1);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Company>>(result);
            var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
            var company = Assert.IsType<Company>(okResult.Value);
            Assert.Equal(1, company.Id);
        }

        /// <summary>
        /// Validates that GetById returns 404 NotFound for non-existent company.
        /// </summary>
        [Fact]
        public async Task GetById_ShouldReturnNotFound_WhenCompanyDoesNotExist()
        {
            // Arrange
            var controller = CreateController();

            // Act
            var result = await controller.GetById(99);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Company>>(result);
            Assert.IsType<NotFoundResult>(actionResult.Result);
        }

        /// <summary>
        /// Validates that Update successfully modifies an existing company.
        /// </summary>
        [Fact]
        public async Task Update_ShouldUpdateCompany_WhenCompanyExists()
        {
            // Arrange
            var testCompany = CreateTestCompany(1);
            await _context.Companies.AddAsync(testCompany);
            await _context.SaveChangesAsync();
            _context.Entry(testCompany).State = EntityState.Detached; // Detach to avoid tracking issues

            var controller = CreateController();
            var updatedCompany = CreateTestCompany(1, "Updated Name");

            // Act
            var result = await controller.Update(1, updatedCompany);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Company>>(result);
            Assert.IsType<OkObjectResult>(actionResult.Result);
            var companyInDb = await _context.Companies.FindAsync(1);
            Assert.NotNull(companyInDb);
            Assert.Equal("Updated Name", companyInDb.Name);
        }

        /// <summary>
        /// Validates that Update returns BadRequest when URL ID does not match body ID.
        /// This prevents accidental updates to wrong records.
        /// </summary>
        [Fact]
        public async Task Update_ShouldReturnBadRequest_WhenIdsDoNotMatch()
        {
            // Arrange
            var controller = CreateController();
            var company = CreateTestCompany(1);

            // Act
            var result = await controller.Update(2, company);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Company>>(result);
            Assert.IsType<BadRequestObjectResult>(actionResult.Result);
        }

        /// <summary>
        /// Validates that Create successfully adds a new company to the database.
        /// </summary>
        [Fact]
        public async Task Create_ShouldCreateCompany()
        {
            // Arrange
            var controller = CreateController();
            var newCompany = new Company { Name = "New Company" };

            // Act
            var result = await controller.Create(newCompany);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Company>>(result);
            var createdAtActionResult = Assert.IsType<CreatedAtActionResult>(actionResult.Result);
            var company = Assert.IsType<Company>(createdAtActionResult.Value);
            Assert.Equal("New Company", company.Name);
            Assert.Equal(1, await _context.Companies.CountAsync());
        }

        /// <summary>
        /// Validates that Delete successfully removes a company from the database.
        /// </summary>
        [Fact]
        public async Task Delete_ShouldDeleteCompany_WhenCompanyExists()
        {
            // Arrange
            var testCompany = CreateTestCompany(1);
            await _context.Companies.AddAsync(testCompany);
            await _context.SaveChangesAsync();
            var controller = CreateController();

            // Act
            var result = await controller.Delete(1);

            // Assert
            Assert.IsType<NoContentResult>(result);
            Assert.Equal(0, await _context.Companies.CountAsync());
        }

        /// <summary>
        /// Validates that Delete returns NotFound when attempting to delete a non-existent company.
        /// </summary>
        [Fact]
        public async Task Delete_ShouldReturnNotFound_WhenCompanyDoesNotExist()
        {
            // Arrange
            var controller = CreateController();

            // Act
            var result = await controller.Delete(99);

            // Assert
            Assert.IsType<NotFoundResult>(result);
        }

        /// <summary>
        /// Validates that GetAll returns an empty list when no companies exist.
        /// </summary>
        [Fact]
        public async Task GetAll_ShouldReturnEmptyList_WhenNoCompaniesExist()
        {
            // Arrange
            var controller = CreateController();

            // Act
            var result = await controller.GetAll();

            // Assert
            var actionResult = Assert.IsType<ActionResult<IEnumerable<Company>>>(result);
            var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
            var returnedCompanies = Assert.IsAssignableFrom<IEnumerable<Company>>(okResult.Value);
            Assert.Empty(returnedCompanies);
        }

        /// <summary>
        /// Validates that Create detects duplicate company names and returns Conflict.
        /// </summary>
        [Fact]
        public async Task Create_ShouldReturnConflict_WhenCompanyNameAlreadyExists()
        {
            // Arrange
            var company = CreateTestCompany(1, "Duplicate Name");
            await _context.Companies.AddAsync(company);
            await _context.SaveChangesAsync();

            var controller = CreateController();
            var duplicateCompany = new Company { Name = "Duplicate Name" };

            // Act
            var result = await controller.Create(duplicateCompany);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Company>>(result);
            var conflictResult = Assert.IsType<ConflictObjectResult>(actionResult.Result);
            Assert.NotNull(conflictResult.Value);
        }

        /// <summary>
        /// Validates that Update detects duplicate names when updating a company.
        /// </summary>
        [Fact]
        public async Task Update_ShouldReturnConflict_WhenNameAlreadyExistsForAnotherCompany()
        {
            // Arrange
            var company1 = CreateTestCompany(1, "Company A");
            var company2 = CreateTestCompany(2, "Company B");
            await _context.Companies.AddRangeAsync(company1, company2);
            await _context.SaveChangesAsync();

            var controller = CreateController();
            var updateAttempt = new Company { Id = 2, Name = "Company A" }; // Try to rename to existing name

            // Act
            var result = await controller.Update(2, updateAttempt);

            // Assert
            var actionResult = Assert.IsType<ActionResult<Company>>(result);
            Assert.IsType<ConflictObjectResult>(actionResult.Result);
        }
    }
}
