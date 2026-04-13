using System.Globalization;
using System.Text.Json;
using Api.Data;
using Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Api.Services
{
    /// <summary>
    /// Extracted persistence patterns from LayoutController, made reusable.
    /// These helpers mirror the exact logic LayoutController uses for widget + input persistence.
    ///
    /// INVARIANT: SaveWidgetInputs() may ONLY be called after the Widget entity has been
    /// persisted to the database and has a valid (> 0) Id. This is because WidgetInput
    /// depends on Widget.Id for both the navigation FK and the Widget_ID string column.
    /// Callers must call SaveChangesAsync() on the widget first.
    /// </summary>
    public static class WidgetPersistenceHelpers
    {
        /// <summary>
        /// Creates a Widget entity from position/type/comment data.
        /// Does NOT persist — caller must add to context and SaveChangesAsync.
        /// </summary>
        public static Widget CreateWidgetEntity(
            int layoutId,
            string? type,
            float posX,
            float posY,
            float width,
            float height,
            string? comment = null)
        {
            return new Widget
            {
                LayoutId = layoutId,
                Type = type,
                PosX = posX,
                PosY = posY,
                Width = width,
                Height = height,
                Comment = comment
            };
        }

        /// <summary>
        /// Saves widget input key-value pairs to the WidgetInput table.
        ///
        /// PRECONDITION: Every Widget in the list MUST already be persisted with a valid Id > 0.
        /// If this precondition is violated, the inputs will be silently skipped (matching
        /// LayoutController behavior which checks widgetId <= 0).
        ///
        /// This mirrors LayoutController.SaveWidgetInputs exactly:
        ///   - Sets Widget navigation property (EF FK)
        ///   - Sets Widget_ID string column
        ///   - Serializes value as JSON
        /// </summary>
        public static void SaveWidgetInputs(
            CBoardsContext context,
            Widget widget,
            Dictionary<string, object?>? inputs)
        {
            if (inputs == null || inputs.Count == 0)
                return;

            var widgetId = widget.Id;
            if (widgetId <= 0)
                throw new InvalidOperationException(
                    $"Cannot save inputs for widget with Id={widgetId}. " +
                    "Widget must be persisted (SaveChangesAsync) before calling SaveWidgetInputs.");

            foreach (var (key, value) in inputs)
            {
                if (string.IsNullOrWhiteSpace(key))
                    continue;

                context.WidgetsInputs.Add(new WidgetInput
                {
                    Widget = widget,
                    Widget_ID = widgetId.ToString(CultureInfo.InvariantCulture),
                    Key = key,
                    Value = JsonSerializer.Serialize(value)
                });
            }
        }

        /// <summary>
        /// Removes all WidgetInput rows for a given widget ID.
        /// Uses the same shadow-property query pattern as LayoutController.BuildInputLookupAsync.
        /// </summary>
        public static async Task RemoveWidgetInputsAsync(
            CBoardsContext context,
            int widgetId,
            CancellationToken ct = default)
        {
            var inputs = await context.WidgetsInputs
                .Where(wi => EF.Property<int>(wi, "WidgetId") == widgetId)
                .ToListAsync(ct);

            context.WidgetsInputs.RemoveRange(inputs);
        }

        /// <summary>
        /// Builds an input lookup dictionary: widgetId → { key → deserialized value }.
        /// Mirrors LayoutController.BuildInputLookupAsync exactly.
        /// </summary>
        public static async Task<Dictionary<int, Dictionary<string, object?>>> BuildInputLookupAsync(
            CBoardsContext context,
            IEnumerable<int> widgetIds,
            CancellationToken ct = default)
        {
            var ids = widgetIds.Distinct().ToList();
            if (ids.Count == 0)
                return new Dictionary<int, Dictionary<string, object?>>();

            var rows = await context.WidgetsInputs
                .AsNoTracking()
                .Where(input => ids.Contains(EF.Property<int>(input, "WidgetId")))
                .Select(input => new
                {
                    WidgetId = EF.Property<int>(input, "WidgetId"),
                    input.Key,
                    input.Value
                })
                .ToListAsync(ct);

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

        /// <summary>
        /// Converts a Layout entity + input lookup into the LayoutDto shape used by LayoutController.
        /// Mirrors LayoutController.ToDto exactly.
        /// </summary>
        public static api.Controllers.LayoutController.LayoutDto ToLayoutDto(
            Layout layout,
            Dictionary<int, Dictionary<string, object?>> inputLookup)
        {
            return new api.Controllers.LayoutController.LayoutDto
            {
                Id = layout.Id,
                Name = layout.Name,
                DisplayName = string.IsNullOrWhiteSpace(layout.DisplayName)
                    ? layout.Name
                    : layout.DisplayName,
                BoardIds = layout.Boards?.Select(b => b.Id).ToList() ?? new List<int>(),
                Widgets = layout.Widgets.Select(widget =>
                    new api.Controllers.LayoutController.WidgetDto
                    {
                        Type = widget.Type,
                        PosX = widget.PosX,
                        PosY = widget.PosY,
                        Width = widget.Width,
                        Height = widget.Height,
                        Comment = widget.Comment,
                        Inputs = inputLookup.TryGetValue(widget.Id, out var inputs)
                            ? inputs
                            : new Dictionary<string, object?>()
                    }).ToList()
            };
        }

        /// <summary>
        /// Deserializes a raw JSON string value from the WidgetInput table.
        /// Mirrors LayoutController.DeserializeInputValue exactly.
        /// </summary>
        public static object? DeserializeInputValue(string rawValue)
        {
            if (string.IsNullOrWhiteSpace(rawValue))
                return rawValue;

            try
            {
                using var doc = JsonDocument.Parse(rawValue);
                return ConvertJsonElement(doc.RootElement);
            }
            catch
            {
                return rawValue;
            }
        }

        private static object? ConvertJsonElement(JsonElement element)
        {
            return element.ValueKind switch
            {
                JsonValueKind.String => element.GetString(),
                JsonValueKind.Number => element.TryGetInt64(out var intValue)
                    ? intValue
                    : element.GetDouble(),
                JsonValueKind.True => true,
                JsonValueKind.False => false,
                JsonValueKind.Null => null,
                JsonValueKind.Array => element.EnumerateArray().Select(ConvertJsonElement).ToList(),
                JsonValueKind.Object => element.EnumerateObject()
                    .ToDictionary(property => property.Name, property => ConvertJsonElement(property.Value)),
                _ => element.GetRawText()
            };
        }
    }
}
