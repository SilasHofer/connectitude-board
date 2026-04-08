using Api.Data;
using Api.Extensions;
using Api.Hubs;
using Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Text.Json;

namespace api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class LayoutController : ControllerBase
    {
        private sealed class WidgetWithInputs
        {
            public Widget Widget { get; set; } = null!;
            public Dictionary<string, object?> Inputs { get; set; } = new();
        }
        public sealed class WidgetDto
        {
            public string? Type { get; set; }
            public float PosX { get; set; }
            public float PosY { get; set; }
            public float Width { get; set; }
            public float Height { get; set; }
            public Dictionary<string, object?> Inputs { get; set; } = new();
            public List<WidgetCalendarDataDto>? CalendarData { get; set; } = null;
            public JsonElement? ProductionData { get; set; } = null;
        }

        public sealed class WidgetCalendarDataBatchDto
        {
            public string WidgetTempId { get; set; } = string.Empty; // temp id from frontend, string for flexibility
            public List<WidgetCalendarDataDto> Data { get; set; } = new();
        }

        public sealed class WidgetCalendarDataDto
        {
            public string Date { get; set; } = string.Empty; // ISO string
            public string Value { get; set; } = string.Empty;
            public string? Comment { get; set; }
        }

        public sealed class LayoutDto
        {
            [System.Text.Json.Serialization.JsonPropertyName("id")]
            public int Id { get; set; }
            [Required]
            public string Name { get; set; } = string.Empty;
            public string DisplayName { get; set; } = string.Empty;
            public List<int> BoardIds { get; set; } = new();
            public List<WidgetDto> Widgets { get; set; } = new();
        }

        private readonly CBoardsContext _context;
        private readonly IHubContext<RemoteControlHub> _hub;

        public LayoutController(CBoardsContext context, IHubContext<RemoteControlHub> hub)
        {
            _context = context;
            _hub = hub;
        }

        // GET api/layout
        [HttpGet]
        public async Task<ActionResult<IEnumerable<LayoutDto>>> GetAll()
        {
            var layouts = await _context.Layouts
                .AsNoTracking()
                .Include(l => l.Widgets)
                .ToListAsync();

            var inputLookup = await BuildInputLookupAsync(layouts.SelectMany(layout => layout.Widgets).Select(widget => widget.Id));
            var dtos = layouts.Select(layout => ToDto(layout, inputLookup)).ToList();
            return Ok(dtos);
        }

        // GET api/layout/{name}
        [HttpGet("{name}")]
        public async Task<ActionResult<LayoutDto>> GetByName(string name)
        {
            var layout = await _context.Layouts
                .AsNoTracking()
                .Include(l => l.Widgets)
                .FirstOrDefaultAsync(l => l.Name == name);

            if (layout == null)
            {
                return NotFound();
            }

            var inputLookup = await BuildInputLookupAsync(layout.Widgets.Select(widget => widget.Id));
            return Ok(await ToDetailedDtoAsync(layout, inputLookup));
        }

        // // GET api/layout/{name}
        // [HttpGet("{name}")]
        // public async Task<ActionResult<LayoutDto>> GetByName(string name)
        // {
        //     var layout = await _context.Layouts
        //         .AsNoTracking()
        //         .Include(l => l.Widgets)
        //         .FirstOrDefaultAsync(l => l.Name == name);

        //     if (layout == null)
        //     {
        //         return NotFound();
        //     }

        //     var inputLookup = await BuildInputLookupAsync(layout.Widgets.Select(widget => widget.Id));
        //     return Ok(ToDto(layout, inputLookup));
        // }

        // GET api/layout/{name}
        [HttpGet("{id:int}")]
        public async Task<ActionResult<LayoutDto>> GetById(int id)
        {
            var layout = await _context.Layouts
                .AsNoTracking()
                .Include(l => l.Widgets)
                .FirstOrDefaultAsync(l => l.Id == id);

            if (layout == null)
            {
                return NotFound();
            }

            var inputLookup = await BuildInputLookupAsync(layout.Widgets.Select(widget => widget.Id));
            return Ok(await ToDetailedDtoAsync(layout, inputLookup));
        }

        // POST api/layout
        // Body: { "name": "1", "widgets": [...] }
        [HttpPost]
        public async Task<ActionResult<LayoutDto>> Create(LayoutDto request)
        {
            if (string.IsNullOrWhiteSpace(request.Name))
                return BadRequest("Layout name is required.");

            if (request.BoardIds.Any())
            {
                var missing = request.BoardIds.Where(id => !_context.Boards.Any(b => b.Id == id)).ToList();
                if (missing.Any())
                    return BadRequest($"Board(s) with id(s) '{string.Join(", ", missing)}' do not exist.");
            }

            if (await _context.Layouts.AnyAsync(l => l.Name == request.Name))
                return Conflict($"Layout '{request.Name}' already exists.");


            var mappedWidgets = MapWidgets(request.Widgets);
            var boards = request.BoardIds.Any() ? _context.Boards.Where(b => request.BoardIds.Contains(b.Id)).ToList() : new List<Board>();
            var layout = new Layout
            {
                Name = request.Name,
                DisplayName = string.IsNullOrWhiteSpace(request.DisplayName) ? request.Name : request.DisplayName,
                Boards = boards,
                Widgets = mappedWidgets.Select(item => item.Widget).ToList()
            };


            _context.Layouts.Add(layout);
            await _context.SaveChangesAsync();

            SaveWidgetInputs(mappedWidgets);
            await _context.SaveChangesAsync();

            // Reload the layout with Boards and Widgets navigation properties
            var createdLayout = await _context.Layouts
                .Include(l => l.Boards)
                .Include(l => l.Widgets)
                .FirstOrDefaultAsync(l => l.Id == layout.Id);

            // Map widgets by index (order is preserved)
            var createdWidgets = createdLayout.Widgets.ToList();
            for (int i = 0; i < createdWidgets.Count; i++)
            {
                var widgetDto = request.Widgets[i];
                var realWidgetId = createdWidgets[i].Id;

                if (widgetDto.ProductionData != null)
                {
                    foreach (var kvp in widgetDto.ProductionData.Value.EnumerateObject())
                    {
                        var dateStr = kvp.Name;
                        if (!DateTime.TryParse(dateStr, out var date)) continue;
                        var valueObj = kvp.Value;
                        int? value = null;
                        string? valueStr = null;
                        List<string> comments = new();
                        string? commentText = null;
                        if (valueObj.TryGetProperty("value", out var vProp))
                        {
                            if (vProp.ValueKind == System.Text.Json.JsonValueKind.Number)
                                value = vProp.GetInt32();
                            else if (vProp.ValueKind == System.Text.Json.JsonValueKind.String)
                                valueStr = vProp.GetString();
                        }
                        if (valueObj.TryGetProperty("comments", out var cProp) && cProp.ValueKind == System.Text.Json.JsonValueKind.Array)
                        {
                            foreach (var c in cProp.EnumerateArray())
                            {
                                if (c.TryGetProperty("title", out var tProp))
                                {
                                    commentText = tProp.GetString();
                                    break; // Only use first comment for now
                                }
                            }
                        }
                        var calendarData = new WidgetCalendarData
                        {
                            WidgetId = realWidgetId,
                            Date = date,
                            Value = value?.ToString() ?? valueStr ?? "",
                            Comment = commentText
                        };
                        _context.WidgetCalendarData.Add(calendarData);
                    }
                }
                // Also support legacy CalendarData property
                if (widgetDto.CalendarData != null && widgetDto.CalendarData.Count > 0)
                {
                    foreach (var entry in widgetDto.CalendarData)
                    {
                        if (DateTime.TryParse(entry.Date, out var date))
                        {
                            var calendarData = new WidgetCalendarData
                            {
                                WidgetId = realWidgetId,
                                Date = date,
                                Value = entry.Value,
                                Comment = entry.Comment
                            };
                            _context.WidgetCalendarData.Add(calendarData);
                        }
                    }
                }
            }
            await _context.SaveChangesAsync();

            var inputLookup = await BuildInputLookupAsync(createdLayout.Widgets.Select(widget => widget.Id));
            return CreatedAtAction(nameof(GetByName), new { name = createdLayout.Name }, await ToDetailedDtoAsync(createdLayout, inputLookup));
        }

        // PUT api/layout/{name}
        // Updates layout by name. Returns 404 if layout doesn't exist (triggers frontend to create).
        [HttpPut("{name}")]
        public async Task<ActionResult<LayoutDto>> UpdateByName(string name, LayoutDto request, [FromQuery] bool broadcast = false)
        {
            if (string.IsNullOrWhiteSpace(name))
                return BadRequest("Layout name is required.");

            if (request.BoardIds?.Any() == true)
            {
                var missing = request.BoardIds.Where(id => !_context.Boards.Any(b => b.Id == id)).ToList();
                if (missing.Any())
                    return BadRequest($"Board(s) with id(s) '{string.Join(", ", missing)}' do not exist.");
            }

            // Find existing layout by name
            var existing = await _context.Layouts
                .Include(l => l.Widgets)
                .FirstOrDefaultAsync(l => l.Name == name);

            if (existing == null)
                return NotFound();

            // Update existing layout
            existing.Name = request.Name;
            existing.DisplayName = string.IsNullOrWhiteSpace(request.DisplayName) ? existing.DisplayName : request.DisplayName;
            existing.Boards = request.BoardIds?.Any() == true 
                ? _context.Boards.Where(b => request.BoardIds.Contains(b.Id)).ToList() 
                : new List<Board>();

            // Replace widgets: remove old, add new
            _context.Widgets.RemoveRange(existing.Widgets);
            var mappedWidgets = MapWidgets(request.Widgets);
            existing.Widgets = mappedWidgets.Select(item => item.Widget).ToList();

            await _context.SaveChangesAsync();
            SaveWidgetInputs(mappedWidgets);
            await _context.SaveChangesAsync();

            // Upsert calendar data for this layout's widgets
            var widgetsList = existing.Widgets.ToList();
            var widgetIds = widgetsList.Select(w => w.Id).ToList();
            var existingCalendarData = _context.WidgetCalendarData
                .Where(cd => widgetIds.Contains(cd.WidgetId))
                .ToList();

            for (int i = 0; i < widgetsList.Count; i++)
            {
                var widgetDto = request.Widgets[i];
                var realWidgetId = widgetsList[i].Id;

                if (widgetDto.ProductionData != null)
                {
                    foreach (var kvp in widgetDto.ProductionData.Value.EnumerateObject())
                    {
                        var dateStr = kvp.Name;
                        if (!DateTime.TryParse(dateStr, out var date)) continue;
                        var valueObj = kvp.Value;
                        int? value = null;
                        string? valueStr = null;
                        List<string> comments = new();
                        string? commentText = null;
                        if (valueObj.TryGetProperty("value", out var vProp))
                        {
                            if (vProp.ValueKind == System.Text.Json.JsonValueKind.Number)
                                value = vProp.GetInt32();
                            else if (vProp.ValueKind == System.Text.Json.JsonValueKind.String)
                                valueStr = vProp.GetString();
                        }
                        if (valueObj.TryGetProperty("comments", out var cProp) && cProp.ValueKind == System.Text.Json.JsonValueKind.Array)
                        {
                            foreach (var c in cProp.EnumerateArray())
                            {
                                if (c.TryGetProperty("title", out var tProp))
                                {
                                    commentText = tProp.GetString();
                                    break;
                                }
                            }
                        }
                        var existingRow = existingCalendarData.FirstOrDefault(cd => cd.WidgetId == realWidgetId && cd.Date.Date == date.Date);
                        if (existingRow != null)
                        {
                            existingRow.Value = value?.ToString() ?? valueStr ?? "";
                            existingRow.Comment = commentText;
                            _context.WidgetCalendarData.Update(existingRow);
                        }
                        else
                        {
                            var calendarData = new WidgetCalendarData
                            {
                                WidgetId = realWidgetId,
                                Date = date,
                                Value = value?.ToString() ?? valueStr ?? "",
                                Comment = commentText
                            };
                            _context.WidgetCalendarData.Add(calendarData);
                        }
                    }
                }
                if (widgetDto.CalendarData != null && widgetDto.CalendarData.Count > 0)
                {
                    foreach (var entry in widgetDto.CalendarData)
                    {
                        if (DateTime.TryParse(entry.Date, out var date))
                        {
                            var existingRow = existingCalendarData.FirstOrDefault(cd => cd.WidgetId == realWidgetId && cd.Date.Date == date.Date);
                            if (existingRow != null)
                            {
                                existingRow.Value = entry.Value;
                                existingRow.Comment = entry.Comment;
                                _context.WidgetCalendarData.Update(existingRow);
                            }
                            else
                            {
                                var calendarData = new WidgetCalendarData
                                {
                                    WidgetId = realWidgetId,
                                    Date = date,
                                    Value = entry.Value,
                                    Comment = entry.Comment
                                };
                                _context.WidgetCalendarData.Add(calendarData);
                            }
                        }
                    }
                }
            }
            await _context.SaveChangesAsync();

            var inputLookup = await BuildInputLookupAsync(existing.Widgets.Select(widget => widget.Id));
            var dto = await ToDetailedDtoAsync(existing, inputLookup);
            if (broadcast) await _hub.NotifyLayoutUpdated(name, dto);
            return Ok(dto);
        }

        // PUT api/layout/{id}
        // Replaces the widget list for the layout
        [HttpPut("{id:int}")]
        public async Task<ActionResult<LayoutDto>> Update(int id, LayoutDto request, [FromQuery] bool broadcast = false)
        {
            if (id != request.Id)
                return BadRequest("ID in URL must match ID in body.");

            if (request.BoardIds.Any())
            {
                var missing = request.BoardIds.Where(id => !_context.Boards.Any(b => b.Id == id)).ToList();
                if (missing.Any())
                    return BadRequest($"Board(s) with id(s) '{string.Join(", ", missing)}' do not exist.");
            }

            var existing = await _context.Layouts
                .Include(l => l.Widgets)
                .FirstOrDefaultAsync(l => l.Id == id);

            if (existing == null)
                return NotFound();

            existing.Name = request.Name;
            existing.Boards = request.BoardIds.Any() ? _context.Boards.Where(b => request.BoardIds.Contains(b.Id)).ToList() : new List<Board>();
            existing.DisplayName = string.IsNullOrWhiteSpace(request.DisplayName) ? existing.DisplayName : request.DisplayName;

            // Replace widgets: remove old, add new
            _context.Widgets.RemoveRange(existing.Widgets);
            var mappedWidgets = MapWidgets(request.Widgets);
            existing.Widgets = mappedWidgets.Select(item => item.Widget).ToList();

            await _context.SaveChangesAsync();

            SaveWidgetInputs(mappedWidgets);
            await _context.SaveChangesAsync();

            // Upsert calendar data for this layout's widgets
            var widgetsList = existing.Widgets.ToList();
            var widgetIds = widgetsList.Select(w => w.Id).ToList();
            // Load all existing calendar data for these widgets
            var existingCalendarData = _context.WidgetCalendarData
                .Where(cd => widgetIds.Contains(cd.WidgetId))
                .ToList();

            for (int i = 0; i < widgetsList.Count; i++)
            {
                var widgetDto = request.Widgets[i];
                var realWidgetId = widgetsList[i].Id;

                if (widgetDto.ProductionData != null)
                {
                    foreach (var kvp in widgetDto.ProductionData.Value.EnumerateObject())
                    {
                        var dateStr = kvp.Name;
                        if (!DateTime.TryParse(dateStr, out var date)) continue;
                        var valueObj = kvp.Value;
                        int? value = null;
                        string? valueStr = null;
                        List<string> comments = new();
                        string? commentText = null;
                        if (valueObj.TryGetProperty("value", out var vProp))
                        {
                            if (vProp.ValueKind == System.Text.Json.JsonValueKind.Number)
                                value = vProp.GetInt32();
                            else if (vProp.ValueKind == System.Text.Json.JsonValueKind.String)
                                valueStr = vProp.GetString();
                        }
                        if (valueObj.TryGetProperty("comments", out var cProp) && cProp.ValueKind == System.Text.Json.JsonValueKind.Array)
                        {
                            foreach (var c in cProp.EnumerateArray())
                            {
                                if (c.TryGetProperty("title", out var tProp))
                                {
                                    commentText = tProp.GetString();
                                    break;
                                }
                            }
                        }
                        var existingRow = existingCalendarData.FirstOrDefault(cd => cd.WidgetId == realWidgetId && cd.Date.Date == date.Date);
                        if (existingRow != null)
                        {
                            existingRow.Value = value?.ToString() ?? valueStr ?? "";
                            existingRow.Comment = commentText;
                            _context.WidgetCalendarData.Update(existingRow);
                        }
                        else
                        {
                            var calendarData = new WidgetCalendarData
                            {
                                WidgetId = realWidgetId,
                                Date = date,
                                Value = value?.ToString() ?? valueStr ?? "",
                                Comment = commentText
                            };
                            _context.WidgetCalendarData.Add(calendarData);
                        }
                    }
                }
                if (widgetDto.CalendarData != null && widgetDto.CalendarData.Count > 0)
                {
                    foreach (var entry in widgetDto.CalendarData)
                    {
                        if (DateTime.TryParse(entry.Date, out var date))
                        {
                            var existingRow = existingCalendarData.FirstOrDefault(cd => cd.WidgetId == realWidgetId && cd.Date.Date == date.Date);
                            if (existingRow != null)
                            {
                                existingRow.Value = entry.Value;
                                existingRow.Comment = entry.Comment;
                                _context.WidgetCalendarData.Update(existingRow);
                            }
                            else
                            {
                                var calendarData = new WidgetCalendarData
                                {
                                    WidgetId = realWidgetId,
                                    Date = date,
                                    Value = entry.Value,
                                    Comment = entry.Comment
                                };
                                _context.WidgetCalendarData.Add(calendarData);
                            }
                        }
                    }
                }
            }
            await _context.SaveChangesAsync();

            var inputLookup = await BuildInputLookupAsync(widgetsList.Select(widget => widget.Id));
            var dto = await ToDetailedDtoAsync(existing, inputLookup);
            if (broadcast) await _hub.NotifyLayoutUpdated(existing.Name, dto);
            return Ok(dto);
        }

        // DELETE api/layout/{name}
        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            var layout = await _context.Layouts
                .Include(l => l.Widgets)
                .FirstOrDefaultAsync(l => l.Id == id);

            if (layout == null)
                return NotFound();

            _context.Layouts.Remove(layout);
            await _context.SaveChangesAsync();
            return NoContent();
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

        private static LayoutDto ToDto(Layout layout, Dictionary<int, Dictionary<string, object?>> inputLookup)
        {
            // This method is now only used for POST/PUT, not GET
            return new LayoutDto
            {
                Id = layout.Id,
                Name = layout.Name,
                DisplayName = string.IsNullOrWhiteSpace(layout.DisplayName) ? layout.Name : layout.DisplayName,
                BoardIds = layout.Boards?.Select(b => b.Id).ToList() ?? new List<int>(),
                Widgets = layout.Widgets.Select(widget => new WidgetDto
                {
                    Type = widget.Type,
                    PosX = widget.PosX,
                    PosY = widget.PosY,
                    Width = widget.Width,
                    Height = widget.Height,
                    Inputs = inputLookup.TryGetValue(widget.Id, out var inputs)
                        ? inputs
                        : new Dictionary<string, object?>(),
                    CalendarData = null
                }).ToList()
            };
        }

        private async Task<LayoutDto> ToDetailedDtoAsync(Layout layout, Dictionary<int, Dictionary<string, object?>> inputLookup)
        {
            var widgetIds = layout.Widgets.Select(w => w.Id).ToList();
            var calendarData = await _context.WidgetCalendarData
                .Where(cd => widgetIds.Contains(cd.WidgetId))
                .ToListAsync();

            var widgetsWithCalendar = layout.Widgets.Select(widget =>
            {
                var widgetDto = new WidgetDto
                {
                    Type = widget.Type,
                    PosX = widget.PosX,
                    PosY = widget.PosY,
                    Width = widget.Width,
                    Height = widget.Height,
                    Inputs = inputLookup.TryGetValue(widget.Id, out var inputs)
                        ? inputs
                        : new Dictionary<string, object?>(),
                    CalendarData = null
                };

                var data = calendarData
                    .Where(cd => cd.WidgetId == widget.Id)
                    .Select(cd => new WidgetCalendarDataDto
                    {
                        Date = cd.Date.ToString("yyyy-MM-dd"),
                        Value = cd.Value,
                        Comment = cd.Comment
                    })
                    .ToList();

                if (data.Count > 0)
                {
                    widgetDto.CalendarData = data;
                }

                return widgetDto;
            }).ToList();

            return new LayoutDto
            {
                Id = layout.Id,
                Name = layout.Name,
                DisplayName = string.IsNullOrWhiteSpace(layout.DisplayName) ? layout.Name : layout.DisplayName,
                BoardIds = layout.Boards?.Select(b => b.Id).ToList() ?? new List<int>(),
                Widgets = widgetsWithCalendar
            };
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
    }
}
