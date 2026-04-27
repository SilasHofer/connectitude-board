using System.Collections.Generic;
using System.Threading.Tasks;
using Api.Data;
using Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class BoardController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public BoardController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<Board>>> GetAll()
        {
            List<Board> boards = await _context.Boards
                .Include(b => b.Layouts)
                .ToListAsync();
            return Ok(boards);
        }

        [HttpGet("id/{id:int}")]
        public async Task<ActionResult<Board>> GetById(int id)
        {
            Board? board = await _context.Boards
                .Include(b => b.Layouts)
                .FirstOrDefaultAsync(b => b.Id == id);
            return board == null ? NotFound() : Ok(board);
        }

        [HttpGet("{name}")]
        public async Task<ActionResult<Board>> GetByName(string name)
        {
            Board? board = await _context.Boards
                .Include(b => b.Layouts)
                .FirstOrDefaultAsync(b => b.Name == name);
            return board == null ? NotFound() : Ok(board);
        }

        [HttpPost]
        public async Task<ActionResult<Board>> Create(Board board)
        {
            if (await _context.Boards.AnyAsync(b => b.Name == board.Name))
                return Conflict($"Board with name '{board.Name}' already exists.");

            // Require RoomId
            if (board.RoomId == 0)
                return BadRequest("RoomId is required.");

            // Validate Room exists
            var room = await _context.Rooms.FindAsync(board.RoomId);
            if (room == null)
                return BadRequest($"Room with id {board.RoomId} does not exist.");

            // Accept FK-based payloads and ignore nested navigation objects from clients.
            board.Room = null;

            _context.Boards.Add(board);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetByName), new { name = board.Name }, board);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<Board>> Update(int id, [FromBody] BoardUpdateDto dto)
        {
            Board? existingBoard = await _context.Boards
                .Include(b => b.Layouts)
                .FirstOrDefaultAsync(b => b.Id == id);
            if (existingBoard == null)
                return NotFound();

            // Update only provided fields
            if (dto.Name != null)
                existingBoard.Name = dto.Name;
            if (dto.RoomId.HasValue)
                existingBoard.RoomId = dto.RoomId.Value;

            // Add layout if layoutId is provided
            if (dto.LayoutIdRaw != null)
            {
                int layoutId;
                if (!int.TryParse(dto.LayoutIdRaw, out layoutId))
                    return BadRequest($"layoutId must be a valid integer, got '{dto.LayoutIdRaw}'");
                var layout = await _context.Layouts.FindAsync(layoutId);
                if (layout == null)
                    return BadRequest($"Layout with id {layoutId} not found.");
                if (!existingBoard.Layouts.Any(l => l.Id == layoutId))
                    existingBoard.Layouts.Add(layout);
            }

            await _context.SaveChangesAsync();
            return Ok(existingBoard);
        }
        // DTO for partial board update
        public class BoardUpdateDto
        {
            public string? Name { get; set; }
            public int? RoomId { get; set; }
            [System.Text.Json.Serialization.JsonPropertyName("layoutId")]
            public string? LayoutIdRaw { get; set; }
        }

        [HttpDelete("{name}")]
        public async Task<ActionResult> Delete(string name)
        {
            Board? board = await _context.Boards.FirstOrDefaultAsync(b => b.Name == name);
            if (board == null)
                return NotFound();

            _context.Boards.Remove(board);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}