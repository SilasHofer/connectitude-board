using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Api.Data;
using Api.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class CalendarController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public CalendarController(CBoardsContext context)
        {
            _context = context;
        }

        // GET: api/calendar/{widgetId}
        [HttpGet("{widgetId}")]
        public async Task<ActionResult<IEnumerable<WidgetCalendarData>>> GetData(
            int widgetId,
            [FromQuery] DateTime? from = null,
            [FromQuery] DateTime? to = null)
        {
            var query = _context.WidgetCalendarData.Where(wcd => wcd.WidgetId == widgetId);
            if (from.HasValue)
                query = query.Where(wcd => wcd.Date >= from.Value);
            if (to.HasValue)
                query = query.Where(wcd => wcd.Date <= to.Value);
            var result = await query.ToListAsync();
            return Ok(result);
        }

        // POST: api/calendar
        [HttpPost]
        public async Task<ActionResult<WidgetCalendarData>> Create([FromBody] WidgetCalendarData data)
        {
            _context.WidgetCalendarData.Add(data);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetData), new { widgetId = data.WidgetId }, data);
        }

        // PUT: api/calendar/{id}
        [HttpPut("{id}")]
        public async Task<IActionResult> Update(int id, [FromBody] WidgetCalendarData data)
        {
            if (id != data.Id)
                return BadRequest();

            _context.Entry(data).State = EntityState.Modified;

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                if (!_context.WidgetCalendarData.Any(e => e.Id == id))
                    return NotFound();
                else
                    throw;
            }

            return NoContent();
        }

        // DELETE: api/calendar/{id}
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var data = await _context.WidgetCalendarData.FindAsync(id);
            if (data == null)
                return NotFound();

            _context.WidgetCalendarData.Remove(data);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}