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
    public class StandupController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public StandupController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<Standup>>> GetAll()
        {
            List<Standup> standups = await _context.Standups.ToListAsync();
            return Ok(standups);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<Standup>> GetById(int id)
        {
            Standup? standup = await _context.Standups.FindAsync(id);
            return standup == null ? NotFound() : Ok(standup);
        }

        [HttpPost]
        public async Task<ActionResult<Standup>> Create(Standup standup)
        {
            _context.Standups.Add(standup);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = standup.Id }, standup);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<Standup>> Update(int id, Standup standup)
        {
            if (id != standup.Id)
                return BadRequest("Id in URL must match id in body.");

            Standup? existingStandup = await _context.Standups.FindAsync(id);
            if (existingStandup == null)
                return NotFound();

            _context.Entry(existingStandup).CurrentValues.SetValues(standup);

            await _context.SaveChangesAsync();
            return Ok(existingStandup);
        }

        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            Standup? standup = await _context.Standups.FindAsync(id);
            if (standup == null)
                return NotFound();

            _context.Standups.Remove(standup);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}