using System.Text.Json;
using Api.Data;
using Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Api.Repositories;

public class CalendarStateRepository : IWidgetStateRepository
{
    private readonly CBoardsContext _db;

    public CalendarStateRepository(CBoardsContext db) => _db = db;

    public async Task<string?> GetAsync(string boardId, string widgetId)
    {
        var rows = await _db.WidgetCalendarData
            .Where(r => r.BoardId == boardId && r.WidgetId == widgetId)
            .ToListAsync();

        if (rows.Count == 0) return null;

        var result = rows.ToDictionary(
            r => r.Date.ToString("yyyy-MM-dd"),
            r => new
            {
                value = r.Value,
                comments = DeserializeComments(r.Comment)
            }
        );

        return JsonSerializer.Serialize(result);
    }

    public async Task SaveAsync(string boardId, string widgetId, string json)
    {
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;

        var existing = await _db.WidgetCalendarData
            .Where(r => r.BoardId == boardId && r.WidgetId == widgetId)
            .ToListAsync();

        var existingByDate = existing.ToDictionary(r => r.Date.Date);
        var incomingDates = new HashSet<DateTime>();

        foreach (var prop in root.EnumerateObject())
        {
            if (!DateTime.TryParse(prop.Name, out var date)) continue;
            incomingDates.Add(date.Date);

            var entry = prop.Value;
            var value = entry.TryGetProperty("value", out var v) ? v.ToString() : "";
            var commentsJson = entry.TryGetProperty("comments", out var c) && c.ValueKind == JsonValueKind.Array
                ? c.GetRawText()
                : null;

            if (existingByDate.TryGetValue(date.Date, out var row))
            {
                row.Value = value;
                row.Comment = commentsJson;
            }
            else
            {
                _db.WidgetCalendarData.Add(new WidgetCalendarData
                {
                    BoardId = boardId,
                    WidgetId = widgetId,
                    Date = date.Date,
                    Value = value,
                    Comment = commentsJson
                });
            }
        }

        // Remove dates no longer in the payload
        _db.WidgetCalendarData.RemoveRange(existing.Where(r => !incomingDates.Contains(r.Date.Date)));

        await _db.SaveChangesAsync();
    }

    public async Task DeleteAsync(string boardId, string widgetId)
    {
        var rows = await _db.WidgetCalendarData
            .Where(r => r.BoardId == boardId && r.WidgetId == widgetId)
            .ToListAsync();

        if (rows.Count == 0) return;

        _db.WidgetCalendarData.RemoveRange(rows);
        await _db.SaveChangesAsync();
    }

    private static object DeserializeComments(string? comment)
    {
        if (string.IsNullOrEmpty(comment)) return Array.Empty<object>();
        try { return (object)JsonSerializer.Deserialize<JsonElement[]>(comment)!; }
        catch { return Array.Empty<object>(); }
    }
}
