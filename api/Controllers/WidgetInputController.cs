using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Api.Data;
using Api.Extensions;
using Api.Hubs;
using Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class WidgetInputController : ControllerBase
    {
        private readonly CBoardsContext _context;
        private readonly IHubContext<RemoteControlHub> _hubContext;

        public WidgetInputController(CBoardsContext context, IHubContext<RemoteControlHub> hubContext)
        {
            _context = context;
            _hubContext = hubContext;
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

        [HttpGet("/api/widget-state/{widgetType}/{boardId}/{widgetId}")]
        public async Task<ActionResult<Dictionary<string, int>>> GetWidgetState(
            string widgetType,
            string boardId,
            string widgetId)
        {
            if (string.IsNullOrWhiteSpace(widgetType) || string.IsNullOrWhiteSpace(boardId) || string.IsNullOrWhiteSpace(widgetId))
                return BadRequest("widgetType, boardId, and widgetId are required.");

            var normalizedWidgetType = NormalizeWidgetType(widgetType);
            var widgetDbId = await ResolveWidgetDbId(boardId, widgetId);

            var scopedKey = BuildScopedDataKey(normalizedWidgetType, boardId, widgetId);
            var scopedBoardKey = BuildScopedBoardKey(normalizedWidgetType, boardId);
            var legacyWidgetKey = BuildLegacyWidgetKey(boardId, widgetId);
            var legacyDataKey = BuildLegacyDataKey(normalizedWidgetType);

            WidgetInput? input = null;

            if (widgetDbId.HasValue)
            {
                input = await _context.WidgetsInputs
                    .FirstOrDefaultAsync(w => EF.Property<int>(w, "WidgetId") == widgetDbId.Value && w.Key == scopedKey);

                if (input == null)
                {
                    input = await _context.WidgetsInputs
                        .FirstOrDefaultAsync(w => EF.Property<int>(w, "WidgetId") == widgetDbId.Value && w.Key == scopedBoardKey);
                }
            }

            if (input == null)
            {
                input = await _context.WidgetsInputs
                    .FirstOrDefaultAsync(w => w.Widget_ID == legacyWidgetKey && w.Key == legacyDataKey);
            }

            if (input == null || string.IsNullOrWhiteSpace(input.Value))
                return Ok(new Dictionary<string, int>());

            try
            {
                var data = JsonSerializer.Deserialize<Dictionary<string, int>>(input.Value)
                    ?? new Dictionary<string, int>();
                return Ok(data);
            }
            catch (JsonException)
            {
                return Ok(new Dictionary<string, int>());
            }
        }

        [HttpPut("/api/widget-state/{widgetType}/{boardId}/{widgetId}")]
        public async Task<ActionResult<Dictionary<string, int>>> PutWidgetState(
            string widgetType,
            string boardId,
            string widgetId,
            [FromBody] Dictionary<string, int>? data)
        {
            if (string.IsNullOrWhiteSpace(widgetType) || string.IsNullOrWhiteSpace(boardId) || string.IsNullOrWhiteSpace(widgetId))
                return BadRequest("widgetType, boardId, and widgetId are required.");

            var normalizedWidgetType = NormalizeWidgetType(widgetType);
            var widgetDbId = await ResolveWidgetDbId(boardId, widgetId);
            if (!widgetDbId.HasValue)
                return BadRequest($"Could not resolve widgetId '{widgetId}' for board '{boardId}'. Save/reload the layout and try again.");

            var scopedKey = BuildScopedDataKey(normalizedWidgetType, boardId, widgetId);
            var scopedBoardKey = BuildScopedBoardKey(normalizedWidgetType, boardId);
            var widgetIdString = widgetDbId.Value.ToString(CultureInfo.InvariantCulture);
            var legacyWidgetKey = BuildLegacyWidgetKey(boardId, widgetId);
            var legacyDataKey = BuildLegacyDataKey(normalizedWidgetType);
            var serialized = JsonSerializer.Serialize(data ?? new Dictionary<string, int>());

            var input = await _context.WidgetsInputs
                .FirstOrDefaultAsync(w => EF.Property<int>(w, "WidgetId") == widgetDbId.Value && w.Key == scopedKey);

            if (input == null)
            {
                input = await _context.WidgetsInputs
                    .FirstOrDefaultAsync(w => EF.Property<int>(w, "WidgetId") == widgetDbId.Value && w.Key == scopedBoardKey);
            }

            if (input == null)
            {
                input = await _context.WidgetsInputs
                    .FirstOrDefaultAsync(w => w.Widget_ID == legacyWidgetKey && w.Key == legacyDataKey);
            }

            if (input == null)
            {
                input = new WidgetInput
                {
                    Widget_ID = widgetIdString,
                    Key = scopedKey,
                    Value = serialized
                };
                _context.WidgetsInputs.Add(input);
                _context.Entry(input).Property("WidgetId").CurrentValue = widgetDbId.Value;
            }
            else
            {
                input.Widget_ID = widgetIdString;
                input.Key = scopedKey;
                input.Value = serialized;
                _context.Entry(input).Property("WidgetId").CurrentValue = widgetDbId.Value;
            }

            await _context.SaveChangesAsync();

            await _hubContext.NotifyWidgetUpdated(
                boardId,
                normalizedWidgetType,
                widgetIdString,
                data ?? new Dictionary<string, int>(),
                widgetId);

            return Ok(data ?? new Dictionary<string, int>());
        }

        private static string NormalizeWidgetType(string widgetType) => widgetType.Trim().ToLowerInvariant();

        private static string BuildScopedDataKey(string widgetType, string boardId, string widgetId)
            => $"{widgetType}Data:{boardId}:{widgetId}";

        private static string BuildScopedBoardKey(string widgetType, string boardId)
            => $"{widgetType}Data:{boardId}";

        private static string BuildLegacyWidgetKey(string boardId, string widgetId)
            => $"{boardId}:{widgetId}";

        private static string BuildLegacyDataKey(string widgetType)
            => widgetType == "green-cross" ? "greenCrossData" : $"{widgetType}Data";

        private async Task<int?> ResolveWidgetDbId(string boardId, string widgetId)
        {
            if (int.TryParse(widgetId, out var numericId))
                return numericId;

            var match = Regex.Match(widgetId, @"^widget-(\d+)$", RegexOptions.IgnoreCase);
            if (!match.Success)
                return null;

            if (!int.TryParse(match.Groups[1].Value, out var oneBasedIndex) || oneBasedIndex <= 0)
                return null;

            var layout = await _context.Layouts
                .AsNoTracking()
                .Include(l => l.Widgets)
                .FirstOrDefaultAsync(l => l.Name == boardId);

            if (layout == null || layout.Widgets.Count == 0)
                return null;

            var ordered = layout.Widgets
                .OrderBy(w => w.PosY)
                .ThenBy(w => w.PosX)
                .ThenBy(w => w.Id)
                .ToList();

            if (oneBasedIndex > ordered.Count)
                return null;

            return ordered[oneBasedIndex - 1].Id;
        }
    }
}