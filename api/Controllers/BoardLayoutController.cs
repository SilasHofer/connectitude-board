using Api.Data;
using Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Text.Json;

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
            public Dictionary<string, object?> Inputs { get; set; } = new();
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
                .ToListAsync();

            var inputLookup = await BuildInputLookupAsync(layouts.SelectMany(layout => layout.Widgets).Select(widget => widget.Id));
            var dtos = layouts.Select(layout => ToDto(layout, inputLookup)).ToList();

            return Ok(dtos);
        }

        // GET api/boardlayout/{name}
        [HttpGet("{name}")]
        public async Task<ActionResult<BoardLayoutDto>> GetByName(string name)
        {
            var layout = await _context.BoardLayouts
                .AsNoTracking()
                .Include(b => b.Widgets)
                .FirstOrDefaultAsync(b => b.Name == name);

            if (layout == null)
            {
                return NotFound();
            }

            var inputLookup = await BuildInputLookupAsync(layout.Widgets.Select(widget => widget.Id));

            return Ok(ToDto(layout, inputLookup));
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

            var mappedWidgets = MapWidgets(request.Widgets);

            var layout = new BoardLayout
            {
                Name = request.Name,
                CompanyId = company.Id,
                CompanyName = company.Name,
                Widgets = mappedWidgets.Select(item => item.Widget).ToList()
            };

            _context.BoardLayouts.Add(layout);
            await _context.SaveChangesAsync();

            SaveWidgetInputs(mappedWidgets);
            await _context.SaveChangesAsync();

            var inputLookup = await BuildInputLookupAsync(layout.Widgets.Select(widget => widget.Id));

            return CreatedAtAction(nameof(GetByName), new { name = layout.Name }, ToDto(layout, inputLookup));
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

            var existingWidgetIds = existing.Widgets.Select(widget => widget.Id).ToList();
            if (existingWidgetIds.Count > 0)
            {
                var existingInputs = await _context.WidgetsInputs
                    .Where(input => existingWidgetIds.Contains(EF.Property<int>(input, "WidgetId")))
                    .ToListAsync();

                if (existingInputs.Count > 0)
                {
                    _context.WidgetsInputs.RemoveRange(existingInputs);
                }
            }

            // Replace widgets: remove old, add new
            _context.Widgets.RemoveRange(existing.Widgets);
            var mappedWidgets = MapWidgets(request.Widgets);
            existing.Widgets = mappedWidgets.Select(item => item.Widget).ToList();

            await _context.SaveChangesAsync();

            SaveWidgetInputs(mappedWidgets);
            await _context.SaveChangesAsync();

            var inputLookup = await BuildInputLookupAsync(existing.Widgets.Select(widget => widget.Id));
            return Ok(ToDto(existing, inputLookup));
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

        private sealed class WidgetWithInputs
        {
            public Widget Widget { get; set; } = null!;
            public Dictionary<string, object?> Inputs { get; set; } = new();
        }

        private static List<WidgetWithInputs> MapWidgets(IEnumerable<WidgetDto>? widgetDtos)
        {
            if (widgetDtos == null)
            {
                return new List<WidgetWithInputs>();
            }

            return widgetDtos.Select(widget => new WidgetWithInputs
            {
                Widget = new Widget
                {
                    Type = widget.Type,
                    PosX = widget.PosX,
                    PosY = widget.PosY,
                    Width = widget.Width,
                    Height = widget.Height
                },
                Inputs = widget.Inputs ?? new Dictionary<string, object?>()
            }).ToList();
        }

        private void SaveWidgetInputs(IEnumerable<WidgetWithInputs> widgetsWithInputs)
        {
            foreach (var item in widgetsWithInputs)
            {
                var widgetId = item.Widget.Id;
                if (widgetId <= 0 || item.Inputs.Count == 0)
                {
                    continue;
                }

                foreach (var (key, value) in item.Inputs)
                {
                    if (string.IsNullOrWhiteSpace(key))
                    {
                        continue;
                    }

                    _context.WidgetsInputs.Add(new WidgetInput
                    {
                        Widget = item.Widget,
                        Widget_ID = widgetId.ToString(CultureInfo.InvariantCulture),
                        Key = key,
                        Value = JsonSerializer.Serialize(value)
                    });
                }
            }
        }

        private async Task<Dictionary<int, Dictionary<string, object?>>> BuildInputLookupAsync(IEnumerable<int> widgetIds)
        {
            var ids = widgetIds.Distinct().ToList();
            if (ids.Count == 0)
            {
                return new Dictionary<int, Dictionary<string, object?>>();
            }

            var rows = await _context.WidgetsInputs
                .AsNoTracking()
                .Where(input => ids.Contains(EF.Property<int>(input, "WidgetId")))
                .Select(input => new
                {
                    WidgetId = EF.Property<int>(input, "WidgetId"),
                    input.Key,
                    input.Value
                })
                .ToListAsync();

            var result = new Dictionary<int, Dictionary<string, object?>>();
            foreach (var row in rows)
            {
                if (!result.TryGetValue(row.WidgetId, out var inputMap))
                {
                    inputMap = new Dictionary<string, object?>();
                    result[row.WidgetId] = inputMap;
                }

                inputMap[row.Key] = DeserializeInputValue(row.Value);
            }

            return result;
        }

        private static object? DeserializeInputValue(string rawValue)
        {
            if (string.IsNullOrWhiteSpace(rawValue))
            {
                return rawValue;
            }

            try
            {
                using var doc = JsonDocument.Parse(rawValue);
                return doc.RootElement.ValueKind switch
                {
                    JsonValueKind.String => doc.RootElement.GetString(),
                    JsonValueKind.Number => doc.RootElement.TryGetInt64(out var intValue)
                        ? intValue
                        : doc.RootElement.GetDouble(),
                    JsonValueKind.True => true,
                    JsonValueKind.False => false,
                    JsonValueKind.Null => null,
                    _ => rawValue
                };
            }
            catch
            {
                return rawValue;
            }
        }

        private static BoardLayoutDto ToDto(BoardLayout layout, Dictionary<int, Dictionary<string, object?>> inputLookup)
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
                    Inputs = inputLookup.TryGetValue(widget.Id, out var inputs)
                        ? inputs
                        : new Dictionary<string, object?>()
                }).ToList()
            };
        }
    }
}
