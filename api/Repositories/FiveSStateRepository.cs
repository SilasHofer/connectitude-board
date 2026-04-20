using System.Text.Json;
using Api.Data;
using Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Api.Repositories;

public class FiveSStateRepository : IWidgetStateRepository
{
    private readonly CBoardsContext _db;

    public FiveSStateRepository(CBoardsContext db) => _db = db;

    public async Task<string?> GetAsync(string boardId, string widgetId)
    {
        var items = await _db.FiveSAuditItems
            .Where(i => i.BoardId == boardId && i.WidgetId == widgetId)
            .OrderBy(i => i.Date)
            .ToListAsync();

        if (items.Count == 0) return null;

        var board = new
        {
            id = "1",
            name = "5S",
            auditItems = items.Select(i => new
            {
                id = i.ItemId,
                area = i.Area,
                notes = i.Notes,
                date = i.Date,
                scores = new
                {
                    sort = i.SortScore,
                    setInOrder = i.SetInOrderScore,
                    shine = i.ShineScore,
                    standardize = i.StandardizeScore,
                    sustain = i.SustainScore
                }
            })
        };

        return JsonSerializer.Serialize(board);
    }

    public async Task SaveAsync(string boardId, string widgetId, string json)
    {
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;

        if (!root.TryGetProperty("auditItems", out var auditItemsEl)) return;

        var incoming = auditItemsEl.EnumerateArray()
            .Select(el => new
            {
                ItemId = el.GetProperty("id").GetString()!,
                Area = el.GetProperty("area").GetString()!,
                Notes = el.TryGetProperty("notes", out var n) && n.ValueKind != JsonValueKind.Null ? n.GetString() : null,
                Date = el.GetProperty("date").GetDateTime(),
                Scores = el.GetProperty("scores")
            })
            .ToList();

        var existing = await _db.FiveSAuditItems
            .Where(i => i.BoardId == boardId && i.WidgetId == widgetId)
            .ToListAsync();

        var existingById = existing.ToDictionary(i => i.ItemId);
        var incomingIds = incoming.Select(i => i.ItemId).ToHashSet();

        foreach (var item in incoming)
        {
            var scores = item.Scores;
            if (existingById.TryGetValue(item.ItemId, out var row))
            {
                row.Area = item.Area;
                row.Notes = item.Notes;
                row.Date = item.Date;
                row.SortScore = scores.GetProperty("sort").GetInt32();
                row.SetInOrderScore = scores.GetProperty("setInOrder").GetInt32();
                row.ShineScore = scores.GetProperty("shine").GetInt32();
                row.StandardizeScore = scores.GetProperty("standardize").GetInt32();
                row.SustainScore = scores.GetProperty("sustain").GetInt32();
            }
            else
            {
                _db.FiveSAuditItems.Add(new FiveSAuditItem
                {
                    BoardId = boardId,
                    WidgetId = widgetId,
                    ItemId = item.ItemId,
                    Area = item.Area,
                    Notes = item.Notes,
                    Date = item.Date,
                    SortScore = scores.GetProperty("sort").GetInt32(),
                    SetInOrderScore = scores.GetProperty("setInOrder").GetInt32(),
                    ShineScore = scores.GetProperty("shine").GetInt32(),
                    StandardizeScore = scores.GetProperty("standardize").GetInt32(),
                    SustainScore = scores.GetProperty("sustain").GetInt32()
                });
            }
        }

        _db.FiveSAuditItems.RemoveRange(existing.Where(i => !incomingIds.Contains(i.ItemId)));

        await _db.SaveChangesAsync();
    }

    public async Task DeleteAsync(string boardId, string widgetId)
    {
        var items = await _db.FiveSAuditItems
            .Where(i => i.BoardId == boardId && i.WidgetId == widgetId)
            .ToListAsync();

        if (items.Count == 0) return;

        _db.FiveSAuditItems.RemoveRange(items);
        await _db.SaveChangesAsync();
    }
}
