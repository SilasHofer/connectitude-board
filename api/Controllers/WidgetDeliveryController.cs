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
    public class WidgetDeliveryController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public WidgetDeliveryController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<WidgetDelivery>>> GetAll()
        {
            List<WidgetDelivery> widgetDeliveries = await _context.WidgetDeliveries.ToListAsync();
            return Ok(widgetDeliveries);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<WidgetDelivery>> GetById(int id)
        {
            WidgetDelivery? widgetDelivery = await _context.WidgetDeliveries.FindAsync(id);
            return widgetDelivery == null ? NotFound() : Ok(widgetDelivery);
        }

        [HttpPost]
        public async Task<ActionResult<WidgetDelivery>> Create(WidgetDelivery widgetDelivery)
        {
            _context.WidgetDeliveries.Add(widgetDelivery);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = widgetDelivery.Id }, widgetDelivery);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<WidgetDelivery>> Update(int id, WidgetDelivery widgetDelivery)
        {
            if (id != widgetDelivery.Id)
                return BadRequest("Id in URL must match id in body.");

            WidgetDelivery? existingWidgetDelivery = await _context.WidgetDeliveries.FindAsync(id);
            if (existingWidgetDelivery == null)
                return NotFound();

            _context.Entry(existingWidgetDelivery).CurrentValues.SetValues(widgetDelivery);

            await _context.SaveChangesAsync();
            return Ok(existingWidgetDelivery);
        }

        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            WidgetDelivery? widgetDelivery = await _context.WidgetDeliveries.FindAsync(id);
            if (widgetDelivery == null)
                return NotFound();

            _context.WidgetDeliveries.Remove(widgetDelivery);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}