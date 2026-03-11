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
    public class WidgetQualityController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public WidgetQualityController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<WidgetQuality>>> GetAll()
        {
            List<WidgetQuality> widgetQualities = await _context.WidgetQualities.ToListAsync();
            return Ok(widgetQualities);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<WidgetQuality>> GetById(int id)
        {
            WidgetQuality? widgetQuality = await _context.WidgetQualities.FindAsync(id);
            return widgetQuality == null ? NotFound() : Ok(widgetQuality);
        }

        [HttpPost]
        public async Task<ActionResult<WidgetQuality>> Create(WidgetQuality widgetQuality)
        {
            _context.WidgetQualities.Add(widgetQuality);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = widgetQuality.Id }, widgetQuality);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<WidgetQuality>> Update(int id, WidgetQuality widgetQuality)
        {
            if (id != widgetQuality.Id)
                return BadRequest("Id in URL must match id in body.");

            WidgetQuality? existingWidgetQuality = await _context.WidgetQualities.FindAsync(id);
            if (existingWidgetQuality == null)
                return NotFound();

            _context.Entry(existingWidgetQuality).CurrentValues.SetValues(widgetQuality);

            await _context.SaveChangesAsync();
            return Ok(existingWidgetQuality);
        }

        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            WidgetQuality? widgetQuality = await _context.WidgetQualities.FindAsync(id);
            if (widgetQuality == null)
                return NotFound();

            _context.WidgetQualities.Remove(widgetQuality);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}