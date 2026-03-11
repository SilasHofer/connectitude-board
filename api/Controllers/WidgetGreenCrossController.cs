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
    public class WidgetGreenCrossController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public WidgetGreenCrossController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<WidgetGreenCross>>> GetAll()
        {
            List<WidgetGreenCross> widgetGreenCrosses = await _context.WidgetGreenCrosses.ToListAsync();
            return Ok(widgetGreenCrosses);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<WidgetGreenCross>> GetById(int id)
        {
            WidgetGreenCross? widgetGreenCross = await _context.WidgetGreenCrosses.FindAsync(id);
            return widgetGreenCross == null ? NotFound() : Ok(widgetGreenCross);
        }

        [HttpPost]
        public async Task<ActionResult<WidgetGreenCross>> Create(WidgetGreenCross widgetGreenCross)
        {
            _context.WidgetGreenCrosses.Add(widgetGreenCross);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = widgetGreenCross.Id }, widgetGreenCross);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<WidgetGreenCross>> Update(int id, WidgetGreenCross widgetGreenCross)
        {
            if (id != widgetGreenCross.Id)
                return BadRequest("Id in URL must match id in body.");

            WidgetGreenCross? existingWidgetGreenCross = await _context.WidgetGreenCrosses.FindAsync(id);
            if (existingWidgetGreenCross == null)
                return NotFound();

            _context.Entry(existingWidgetGreenCross).CurrentValues.SetValues(widgetGreenCross);

            await _context.SaveChangesAsync();
            return Ok(existingWidgetGreenCross);
        }

        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            WidgetGreenCross? widgetGreenCross = await _context.WidgetGreenCrosses.FindAsync(id);
            if (widgetGreenCross == null)
                return NotFound();

            _context.WidgetGreenCrosses.Remove(widgetGreenCross);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}