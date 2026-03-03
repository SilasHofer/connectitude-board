using Api.Data;
using Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class BoardLayoutController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public BoardLayoutController(CBoardsContext context)
        {
            _context = context;
        }

        // GET api/boardlayout
        [HttpGet]
        public async Task<ActionResult<IEnumerable<BoardLayout>>> GetAll()
        {
            return Ok(await _context.BoardLayouts.Include(b => b.Widgets).ToListAsync());
        }

        // GET api/boardlayout/{name}
        [HttpGet("{name}")]
        public async Task<ActionResult<BoardLayout>> GetByName(string name)
        {
            var layout = await _context.BoardLayouts
                .Include(b => b.Widgets)
                .FirstOrDefaultAsync(b => b.Name == name);

            return layout == null ? NotFound() : Ok(layout);
        }

        // POST api/boardlayout
        // Body: { "name": "MyBoard", "companyName": "Acme", "widgets": [...] }
        [HttpPost]
        public async Task<ActionResult<BoardLayout>> Create(BoardLayout layout)
        {
            if (await _context.BoardLayouts.AnyAsync(b => b.Name == layout.Name))
                return Conflict($"BoardLayout '{layout.Name}' already exists.");

            // Auto-create the Company if it doesn't exist yet
            if (!await _context.Companies.AnyAsync(c => c.Name == layout.CompanyName))
                _context.Companies.Add(new Company { Name = layout.CompanyName });

            // Ensure each widget's BoardLayoutName is set correctly
            foreach (var widget in layout.Widgets)
                widget.BoardLayoutId = layout.Id;

            _context.BoardLayouts.Add(layout);
            await _context.SaveChangesAsync();

            return CreatedAtAction(nameof(GetByName), new { name = layout.Name }, layout);
        }

        // PUT api/boardlayout/{name}
        // Replaces the widget list for the layout
        [HttpPut("{name}")]
        public async Task<ActionResult<BoardLayout>> Update(string name, BoardLayout layout)
        {
            if (name != layout.Name)
                return BadRequest("Name in URL must match name in body.");

            var existing = await _context.BoardLayouts
                .Include(b => b.Widgets)
                .FirstOrDefaultAsync(b => b.Name == name);

            if (existing == null)
                return NotFound();

            existing.CompanyName = layout.CompanyName;

            // Replace widgets: remove old, add new
            _context.Widgets.RemoveRange(existing.Widgets);
            foreach (var widget in layout.Widgets)
                widget.BoardLayoutId = layout.Id;
            existing.Widgets = layout.Widgets;

            await _context.SaveChangesAsync();
            return Ok(existing);
        }

        // DELETE api/boardlayout/{name}
        [HttpDelete("{name}")]
        public async Task<ActionResult> Delete(string name)
        {
            var layout = await _context.BoardLayouts.FindAsync(name);
            if (layout == null)
                return NotFound();

            _context.BoardLayouts.Remove(layout);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}
