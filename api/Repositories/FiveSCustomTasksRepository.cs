using System.Text.Json;
using Api.Data;
using Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Api.Repositories;

public class FiveSCustomTasksRepository : IWidgetStateRepository
{
    private readonly CBoardsContext _db;

    public FiveSCustomTasksRepository(CBoardsContext db) => _db = db;

    public async Task<string?> GetAsync(string boardId, string widgetId)
    {
        var items = await _db.FiveSCustomAuditItems
            .Where(i => i.BoardId == boardId && i.WidgetId == widgetId)
            .OrderBy(i => i.Date)
            .Include(i => i.TaskDefs.OrderBy(t => t.TaskOrder))
            .ToListAsync();

        if (items.Count == 0) return null;

        var board = new
        {
            id = widgetId,
            name = "5S Audit Board",
            auditItems = items.Select(i => new
            {
                id = i.ItemId,
                area = i.Area,
                notes = i.Notes,
                date = i.Date,
                taskDefinitions = i.TaskDefs.Select(t => new
                {
                    id = t.TaskDefId,
                    name = t.Name,
                    category = t.Category,
                    order = t.TaskOrder
                }),
                scores = i.TaskDefs.ToDictionary(t => t.TaskDefId, t => t.Score)
            })
        };

        return JsonSerializer.Serialize(board);
    }

    public async Task SaveAsync(string boardId, string widgetId, string json)
    {
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;

        if (!root.TryGetProperty("auditItems", out var auditItemsEl)) return;

        var existing = await _db.FiveSCustomAuditItems
            .Where(i => i.BoardId == boardId && i.WidgetId == widgetId)
            .Include(i => i.TaskDefs)
            .ToListAsync();

        var existingById = existing.ToDictionary(i => i.ItemId);
        var incomingIds = new HashSet<string>();

        foreach (var itemEl in auditItemsEl.EnumerateArray())
        {
            var itemId = itemEl.GetProperty("id").GetString()!;
            var area = itemEl.GetProperty("area").GetString()!;
            var notes = itemEl.TryGetProperty("notes", out var n) && n.ValueKind != JsonValueKind.Null ? n.GetString() : null;
            var date = itemEl.GetProperty("date").GetDateTime();
            incomingIds.Add(itemId);

            FiveSCustomAuditItem auditItem;
            if (existingById.TryGetValue(itemId, out var existingItem))
            {
                auditItem = existingItem;
                auditItem.Area = area;
                auditItem.Notes = notes;
                auditItem.Date = date;
                _db.FiveSCustomTaskDefs.RemoveRange(auditItem.TaskDefs);
            }
            else
            {
                auditItem = new FiveSCustomAuditItem
                {
                    BoardId = boardId,
                    WidgetId = widgetId,
                    ItemId = itemId,
                    Area = area,
                    Notes = notes,
                    Date = date
                };
                _db.FiveSCustomAuditItems.Add(auditItem);
                await _db.SaveChangesAsync();
            }

            // Read scores dict
            var scores = new Dictionary<string, int>();
            if (itemEl.TryGetProperty("scores", out var scoresEl))
                foreach (var score in scoresEl.EnumerateObject())
                    scores[score.Name] = score.Value.GetInt32();

            // Insert task definitions with their scores
            if (itemEl.TryGetProperty("taskDefinitions", out var taskDefsEl))
            {
                foreach (var taskEl in taskDefsEl.EnumerateArray())
                {
                    var taskDefId = taskEl.GetProperty("id").GetString()!;
                    _db.FiveSCustomTaskDefs.Add(new FiveSCustomTaskDef
                    {
                        AuditItemId = auditItem.Id,
                        TaskDefId = taskDefId,
                        Name = taskEl.GetProperty("name").GetString()!,
                        Category = taskEl.GetProperty("category").GetString()!,
                        TaskOrder = taskEl.GetProperty("order").GetInt32(),
                        Score = scores.TryGetValue(taskDefId, out var s) ? s : 3
                    });
                }
            }
        }

        _db.FiveSCustomAuditItems.RemoveRange(existing.Where(i => !incomingIds.Contains(i.ItemId)));

        await _db.SaveChangesAsync();
    }

    public async Task DeleteAsync(string boardId, string widgetId)
    {
        var items = await _db.FiveSCustomAuditItems
            .Where(i => i.BoardId == boardId && i.WidgetId == widgetId)
            .Include(i => i.TaskDefs)
            .ToListAsync();

        if (items.Count == 0) return;

        foreach (var item in items)
        {
            _db.FiveSCustomTaskDefs.RemoveRange(item.TaskDefs);
        }
        _db.FiveSCustomAuditItems.RemoveRange(items);
        await _db.SaveChangesAsync();
    }
}
