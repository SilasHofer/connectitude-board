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
    public class WidgetPeopleController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public WidgetPeopleController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<WidgetPeople>>> GetAll()
        {
            List<WidgetPeople> widgetPeoples = await _context.WidgetPeoples.ToListAsync();
            return Ok(widgetPeoples);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<WidgetPeople>> GetById(int id)
        {
            WidgetPeople? widgetPeople = await _context.WidgetPeoples.FindAsync(id);
            return widgetPeople == null ? NotFound() : Ok(widgetPeople);
        }

        [HttpPost]
        public async Task<ActionResult<WidgetPeople>> Create(WidgetPeople widgetPeople)
        {
            _context.WidgetPeoples.Add(widgetPeople);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = widgetPeople.Id }, widgetPeople);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<WidgetPeople>> Update(int id, WidgetPeople widgetPeople)
        {
            if (id != widgetPeople.Id)
                return BadRequest("Id in URL must match id in body.");

            WidgetPeople? existingWidgetPeople = await _context.WidgetPeoples.FindAsync(id);
            if (existingWidgetPeople == null)
                return NotFound();

            _context.Entry(existingWidgetPeople).CurrentValues.SetValues(widgetPeople);

            await _context.SaveChangesAsync();
            return Ok(existingWidgetPeople);
        }

        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            WidgetPeople? widgetPeople = await _context.WidgetPeoples.FindAsync(id);
            if (widgetPeople == null)
                return NotFound();

            _context.WidgetPeoples.Remove(widgetPeople);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}