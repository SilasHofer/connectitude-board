using Api.Data;
using Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class BoardLayoutController : ControllerBase
    {
        public sealed class WidgetDto
        {
            public string? Type { get; set; }
            public float PosX { get; set; }
            public float PosY { get; set; }
            public float Width { get; set; }
            public float Height { get; set; }
        }

        public sealed class BoardLayoutDto
        {
            [Required]
            public string Name { get; set; } = string.Empty;
            public string CompanyName { get; set; } = "Default Company";
            public List<WidgetDto> Widgets { get; set; } = new();
        }

        private readonly CBoardsContext _context;

        public BoardLayoutController(CBoardsContext context)
        {
            _context = context;
        }

        // GET api/boardlayout
        [HttpGet]
        public async Task<ActionResult<IEnumerable<BoardLayoutDto>>> GetAll()
        {
            var layouts = await _context.BoardLayouts
                .AsNoTracking()
                .Include(b => b.Widgets)
                .Select(layout => ToDto(layout))
                .ToListAsync();

            return Ok(layouts);
        }

        // GET api/boardlayout/{name}
        [HttpGet("{name}")]
        public async Task<ActionResult<BoardLayoutDto>> GetByName(string name)
        {
            var layout = await _context.BoardLayouts
                .AsNoTracking()
                .Include(b => b.Widgets)
                .FirstOrDefaultAsync(b => b.Name == name);

            return layout == null ? NotFound() : Ok(ToDto(layout));
        }

        // POST api/boardlayout
        // Body: { "name": "MyBoard", "companyName": "Acme", "widgets": [...] }
        [HttpPost]
        public async Task<ActionResult<BoardLayoutDto>> Create(BoardLayoutDto request)
        {
            if (string.IsNullOrWhiteSpace(request.Name))
                return BadRequest("Layout name is required.");

            if (await _context.BoardLayouts.AnyAsync(b => b.Name == request.Name))
                return Conflict($"BoardLayout '{request.Name}' already exists.");

            var companyName = NormalizeCompanyName(request.CompanyName);
            var company = await GetOrCreateCompanyAsync(companyName);

            var layout = new BoardLayout
            {
                Name = request.Name,
                CompanyId = company.Id,
                CompanyName = company.Name,
                Widgets = MapWidgets(request.Widgets)
            };

            _context.BoardLayouts.Add(layout);
            await _context.SaveChangesAsync();

            return CreatedAtAction(nameof(GetByName), new { name = layout.Name }, ToDto(layout));
        }

        // PUT api/boardlayout/{name}
        // Replaces the widget list for the layout
        [HttpPut("{name}")]
        public async Task<ActionResult<BoardLayoutDto>> Update(string name, BoardLayoutDto request)
        {
            if (name != request.Name)
                return BadRequest("Name in URL must match name in body.");

            var existing = await _context.BoardLayouts
                .Include(b => b.Widgets)
                .FirstOrDefaultAsync(b => b.Name == name);

            if (existing == null)
                return NotFound();

            var companyName = NormalizeCompanyName(request.CompanyName);
            var company = await GetOrCreateCompanyAsync(companyName);

            existing.CompanyId = company.Id;
            existing.CompanyName = company.Name;

            // Replace widgets: remove old, add new
            _context.Widgets.RemoveRange(existing.Widgets);
            existing.Widgets = MapWidgets(request.Widgets);

            await _context.SaveChangesAsync();
            return Ok(ToDto(existing));
        }

        // DELETE api/boardlayout/{name}
        [HttpDelete("{name}")]
        public async Task<ActionResult> Delete(string name)
        {
            var layout = await _context.BoardLayouts
                .Include(b => b.Widgets)
                .FirstOrDefaultAsync(b => b.Name == name);

            if (layout == null)
                return NotFound();

            _context.BoardLayouts.Remove(layout);
            await _context.SaveChangesAsync();
            return NoContent();
        }

        private static string NormalizeCompanyName(string? value)
        {
            return string.IsNullOrWhiteSpace(value) ? "Default Company" : value.Trim();
        }

        private async Task<Company> GetOrCreateCompanyAsync(string name)
        {
            var company = await _context.Companies.FirstOrDefaultAsync(c => c.Name == name);
            if (company != null)
            {
                return company;
            }

            company = new Company { Name = name };
            _context.Companies.Add(company);
            await _context.SaveChangesAsync();
            return company;
        }

        private static List<Widget> MapWidgets(IEnumerable<WidgetDto>? widgetDtos)
        {
            if (widgetDtos == null)
            {
                return new List<Widget>();
            }

            return widgetDtos.Select(widget => new Widget
            {
                Type = widget.Type,
                PosX = widget.PosX,
                PosY = widget.PosY,
                Width = widget.Width,
                Height = widget.Height
            }).ToList();
        }

        private static BoardLayoutDto ToDto(BoardLayout layout)
        {
            return new BoardLayoutDto
            {
                Name = layout.Name,
                CompanyName = string.IsNullOrWhiteSpace(layout.CompanyName)
                    ? layout.Company?.Name ?? "Default Company"
                    : layout.CompanyName,
                Widgets = layout.Widgets.Select(widget => new WidgetDto
                {
                    Type = widget.Type,
                    PosX = widget.PosX,
                    PosY = widget.PosY,
                    Width = widget.Width,
                    Height = widget.Height,
                }).ToList()
            };
        }
    }
}
