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
    public class RoomController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public RoomController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<Room>>> GetAll()
        {
            List<Room> rooms = await _context.Rooms
                .Include(r => r.Boards)
                .ToListAsync();
            return Ok(rooms);
        }

        [HttpGet("id/{id:int}")]
        public async Task<ActionResult<Room>> GetById(int id)
        {
            Room? room = await _context.Rooms
                .Include(r => r.Boards)
                .FirstOrDefaultAsync(r => r.Id == id);
            return room == null ? NotFound() : Ok(room);
        }

        [HttpGet("{name}")]
        public async Task<ActionResult<Room>> GetByName(string name)
        {
            Room? room = await _context.Rooms
                .Include(r => r.Boards)
                .FirstOrDefaultAsync(r => r.Name == name);
            return room == null ? NotFound() : Ok(room);
        }

        [HttpPost]
        public async Task<ActionResult<Room>> Create(Room room)
        {
            if (await _context.Rooms.AnyAsync(r => r.Name == room.Name))
                return Conflict($"Room with name '{room.Name}' already exists.");

            // Require FacilityId
            if (room.FacilityId == 0)
                return BadRequest("FacilityId is required.");

            // Validate Facility exists
            var facility = await _context.Facilities.FindAsync(room.FacilityId);
            if (facility == null)
                return BadRequest($"Facility with id {room.FacilityId} does not exist.");

            // Accept FK-based payloads and ignore nested navigation objects from clients.
            room.Facility = null;

            _context.Rooms.Add(room);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetByName), new { name = room.Name }, room);
        }

        [HttpPut("{name}")]
        public async Task<ActionResult<Room>> Update(string name, Room room)
        {
            if (name != room.Name)
                return BadRequest("Name in URL must match name in body.");

            Room? existingRoom = await _context.Rooms.FirstOrDefaultAsync(r => r.Name == name);
            if (existingRoom == null)
                return NotFound();

            existingRoom.FacilityId = room.FacilityId;
            existingRoom.Facility = null;

            await _context.SaveChangesAsync();
            return Ok(existingRoom);
        }

        [HttpDelete("{name}")]
        public async Task<ActionResult> Delete(string name)
        {
            Room? room = await _context.Rooms.FirstOrDefaultAsync(r => r.Name == name);
            if (room == null)
                return NotFound();

            _context.Rooms.Remove(room);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}