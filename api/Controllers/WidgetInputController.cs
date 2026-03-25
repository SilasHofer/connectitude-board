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
    public class WidgetInputController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public WidgetInputController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<WidgetInput>>> GetAll()
        {
            List<WidgetInput> widgetInputs = await _context.WidgetsInputs.ToListAsync();
            return Ok(widgetInputs);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<WidgetInput>> GetById(int id)
        {
            WidgetInput? widgetInput = await _context.WidgetsInputs.FindAsync(id);
            return widgetInput == null ? NotFound() : Ok(widgetInput);
        }

        [HttpPost]
        public async Task<ActionResult<WidgetInput>> Create(WidgetInput widgetInput)
        {
            _context.WidgetsInputs.Add(widgetInput);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = widgetInput.Id }, widgetInput);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<WidgetInput>> Update(int id, WidgetInput widgetInput)
        {
            if (id != widgetInput.Id)
                return BadRequest("Id in URL must match id in body.");

            WidgetInput? existingWidgetInput = await _context.WidgetsInputs.FindAsync(id);
            if (existingWidgetInput == null)
                return NotFound();

            _context.Entry(existingWidgetInput).CurrentValues.SetValues(widgetInput);

            await _context.SaveChangesAsync();
            return Ok(existingWidgetInput);
        }

        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            WidgetInput? widgetInput = await _context.WidgetsInputs.FindAsync(id);
            if (widgetInput == null)
                return NotFound();

            _context.WidgetsInputs.Remove(widgetInput);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}