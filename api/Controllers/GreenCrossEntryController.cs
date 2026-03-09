using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Api.Data;
using Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class GreenCrossEntryController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public GreenCrossEntryController(CBoardsContext context)
        {
            _context = context;
        }
        [HttpGet]
        public async Task<ActionResult<IEnumerable<GreenCrossEntry>>> GetAll()
        {
            List<GreenCrossEntry>? entry = await _context.GreenCrossEntries.ToListAsync();
            return Ok(entry);
        }
        [HttpGet("{name}")]
        public async Task<ActionResult<GreenCrossEntry>> GetByName(string name)
        {
            GreenCrossEntry? greenCrossEntry = await _context.GreenCrossEntries.FindAsync(name);
            return greenCrossEntry == null ? NotFound() : Ok(greenCrossEntry);
        }
        [HttpPost]
        public async Task<ActionResult<GreenCrossEntry>> Create(GreenCrossEntry greenCrossEntry)
        {
            if (await _context.GreenCrossEntries.AnyAsync(o => o.Id == greenCrossEntry.Id))
                return Conflict($"Operator with name '{greenCrossEntry.Id}' already exists.");

            _context.GreenCrossEntries.Add(greenCrossEntry);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetByName), new { name = greenCrossEntry.Id }, greenCrossEntry);
        }
        [HttpPut("{ID}")]
        public async Task<ActionResult<GreenCrossEntry>> Update(int ID, GreenCrossEntry greenCrossEntry)
        {
            if (ID != greenCrossEntry.WidgetGreenCrossId)
                return BadRequest("Name in URL must match name in body.");

            GreenCrossEntry? existingEntry = await _context.GreenCrossEntries.FindAsync(ID);
            if (existingEntry == null)
                return NotFound();

            existingEntry.CompanyId = greenCrossEntry.CompanyId;
            existingEntry.Date = greenCrossEntry.Date;
            existingEntry.Safety = greenCrossEntry.Safety;
            existingEntry.Description = greenCrossEntry.Description;
            existingEntry.WidgetGreenCrossId = greenCrossEntry.WidgetGreenCrossId;

            await _context.SaveChangesAsync();
            return Ok(existingEntry);
        }
        [HttpDelete("{ID}")]
        public async Task<ActionResult> Delete(int ID)
        {
            GreenCrossEntry? greenCrossEntry = await _context.GreenCrossEntries.FindAsync(ID);
            if (greenCrossEntry == null)
                return NotFound();

            _context.GreenCrossEntries.Remove(greenCrossEntry);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}
