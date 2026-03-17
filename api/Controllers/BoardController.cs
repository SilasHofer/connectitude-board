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
            List<Board> boards = await _context.Boards.ToListAsync();
            return Ok(boards);
        }

        [HttpGet("id/{id:int}")]
        public async Task<ActionResult<Board>> GetById(int id)
        {
            Board? board = await _context.Boards.FindAsync(id);
            return board == null ? NotFound() : Ok(board);
        }

        [HttpGet("{name}")]
        public async Task<ActionResult<Board>> GetByName(string name)
        {
            Board? board = await _context.Boards.FirstOrDefaultAsync(b => b.Name == name);
            return board == null ? NotFound() : Ok(board);
        }

        [HttpPost]
        public async Task<ActionResult<Board>> Create(Board board)
        {
            if (await _context.Boards.AnyAsync(b => b.Name == board.Name))
                return Conflict($"Board with name '{board.Name}' already exists.");

            // Accept FK-based payloads and ignore nested navigation objects from clients.
            board.Room = null;

            _context.Boards.Add(board);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetByName), new { name = board.Name }, board);
        }

        [HttpPut("{name}")]
        public async Task<ActionResult<Board>> Update(string name, Board board)
        {
            if (name != board.Name)
                return BadRequest("Name in URL must match name in body.");

            Board? existingBoard = await _context.Boards.FirstOrDefaultAsync(b => b.Name == name);
            if (existingBoard == null)
                return NotFound();

            existingBoard.RoomId = board.RoomId;
            existingBoard.Room = null;

            await _context.SaveChangesAsync();
            return Ok(existingBoard);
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