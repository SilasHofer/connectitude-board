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
    public class WidgetCostController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public WidgetCostController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<WidgetCost>>> GetAll()
        {
            List<WidgetCost> widgetCosts = await _context.WidgetCosts.ToListAsync();
            return Ok(widgetCosts);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<WidgetCost>> GetById(int id)
        {
            WidgetCost? widgetCost = await _context.WidgetCosts.FindAsync(id);
            return widgetCost == null ? NotFound() : Ok(widgetCost);
        }

        [HttpPost]
        public async Task<ActionResult<WidgetCost>> Create(WidgetCost widgetCost)
        {
            _context.WidgetCosts.Add(widgetCost);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = widgetCost.Id }, widgetCost);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<WidgetCost>> Update(int id, WidgetCost widgetCost)
        {
            if (id != widgetCost.Id)
                return BadRequest("Id in URL must match id in body.");

            WidgetCost? existingWidgetCost = await _context.WidgetCosts.FindAsync(id);
            if (existingWidgetCost == null)
                return NotFound();

            _context.Entry(existingWidgetCost).CurrentValues.SetValues(widgetCost);

            await _context.SaveChangesAsync();
            return Ok(existingWidgetCost);
        }

        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            WidgetCost? widgetCost = await _context.WidgetCosts.FindAsync(id);
            if (widgetCost == null)
                return NotFound();

            _context.WidgetCosts.Remove(widgetCost);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}