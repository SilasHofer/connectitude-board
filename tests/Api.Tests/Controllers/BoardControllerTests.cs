using Api.Data;
using Api.Models;
using api.Controllers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

public class BoardControllerTests
{
    [Fact]
    public async Task Create_ReturnsBadRequest_WhenRoomIdIsMissing()
    {
        using var db = CreateContext();
        var controller = new BoardController(db);

        var result = await controller.Create(new Board { Name = "Board A", RoomId = 0 });

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal("RoomId is required.", badRequest.Value);
    }

    [Fact]
    public async Task Create_ReturnsConflict_WhenBoardNameAlreadyExists()
    {
        using var db = CreateContext();
        db.Facilities.Add(new Facility { Name = "Facility A" });
        await db.SaveChangesAsync();

        var facilityId = db.Facilities.Single().Id;
        db.Rooms.Add(new Room { Name = "Room A", FacilityId = facilityId });
        await db.SaveChangesAsync();

        db.Boards.Add(new Board { Name = "Board A", RoomId = db.Rooms.Single().Id });
        await db.SaveChangesAsync();

        var controller = new BoardController(db);

        var result = await controller.Create(new Board { Name = "Board A", RoomId = db.Rooms.Single().Id });

        var conflict = Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.Equal("Board with name 'Board A' already exists.", conflict.Value);
    }

    [Fact]
    public async Task Create_ReturnsBadRequest_WhenRoomDoesNotExist()
    {
        using var db = CreateContext();
        var controller = new BoardController(db);

        var result = await controller.Create(new Board { Name = "Board A", RoomId = 999 });

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal("Room with id 999 does not exist.", badRequest.Value);
    }

    [Fact]
    public async Task Create_ReturnsCreatedAtAction_WhenInputIsValid()
    {
        using var db = CreateContext();
        db.Facilities.Add(new Facility { Name = "Facility A" });
        await db.SaveChangesAsync();

        var facilityId = db.Facilities.Single().Id;
        db.Rooms.Add(new Room { Name = "Room A", FacilityId = facilityId });
        await db.SaveChangesAsync();

        var roomId = db.Rooms.Single().Id;
        var controller = new BoardController(db);

        var result = await controller.Create(new Board { Name = "Board A", RoomId = roomId });

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        Assert.Equal(nameof(BoardController.GetByName), created.ActionName);

        var createdBoard = Assert.IsType<Board>(created.Value);
        Assert.True(createdBoard.Id > 0);
        Assert.Equal("Board A", createdBoard.Name);
        Assert.Equal(roomId, createdBoard.RoomId);

        Assert.Equal(1, await db.Boards.CountAsync());
    }

    private static CBoardsContext CreateContext()
    {
        var connection = new SqliteConnection("DataSource=:memory:");
        connection.Open();

        var options = new DbContextOptionsBuilder<CBoardsContext>()
            .UseSqlite(connection)
            .Options;

        var context = new CBoardsContext(options);
        context.Database.EnsureCreated();
        return context;
    }
}
