using System.Text.Json;
using Api.Data;
using Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Api.Repositories;

public class TodoStateRepository : IWidgetStateRepository
{
    private readonly CBoardsContext _db;

    public TodoStateRepository(CBoardsContext db) => _db = db;

    public async Task<string?> GetAsync(string boardId, string widgetId)
    {
        var board = await _db.TodoBoards
            .Where(b => b.BoardId == boardId && b.WidgetId == widgetId)
            .Include(b => b.Columns.OrderBy(c => c.ColOrder))
                .ThenInclude(c => c.Tasks.OrderBy(t => t.TaskOrder))
                    .ThenInclude(t => t.Assignees)
            .FirstOrDefaultAsync();

        if (board == null) return null;

        var result = new
        {
            id = board.Id.ToString(),
            name = board.Name,
            columns = board.Columns.Select(c => new
            {
                id = c.ColumnId,
                name = c.Name,
                order = c.ColOrder,
                tasks = c.Tasks.Select(t => new
                {
                    id = t.TaskId,
                    title = t.Title,
                    description = t.Description,
                    order = t.TaskOrder,
                    createdAt = t.CreatedAt,
                    updatedAt = t.UpdatedAt,
                    assignees = t.Assignees.Select(a => new
                    {
                        id = a.AssigneeId,
                        name = a.AssigneeName
                    })
                })
            })
        };

        return JsonSerializer.Serialize(result);
    }

    public async Task SaveAsync(string boardId, string widgetId, string json)
    {
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;

        // Upsert board
        var board = await _db.TodoBoards
            .Include(b => b.Columns)
                .ThenInclude(c => c.Tasks)
                    .ThenInclude(t => t.Assignees)
            .FirstOrDefaultAsync(b => b.BoardId == boardId && b.WidgetId == widgetId);

        if (board == null)
        {
            board = new TodoBoard { BoardId = boardId, WidgetId = widgetId };
            _db.TodoBoards.Add(board);
            await _db.SaveChangesAsync();
        }

        if (root.TryGetProperty("name", out var nameEl))
            board.Name = nameEl.GetString() ?? board.Name;

        var incomingColumns = root.GetProperty("columns").EnumerateArray().ToList();
        var incomingColumnIds = incomingColumns.Select(c => c.GetProperty("id").GetString()!).ToHashSet();

        var existingColumnsByColId = board.Columns.ToDictionary(c => c.ColumnId);

        foreach (var colEl in incomingColumns)
        {
            var columnId = colEl.GetProperty("id").GetString()!;
            var columnName = colEl.GetProperty("name").GetString()!;
            var columnOrder = colEl.GetProperty("order").GetInt32();

            TodoColumn column;
            if (existingColumnsByColId.TryGetValue(columnId, out var existingCol))
            {
                column = existingCol;
                column.Name = columnName;
                column.ColOrder = columnOrder;
            }
            else
            {
                column = new TodoColumn
                {
                    TodoBoardId = board.Id,
                    ColumnId = columnId,
                    Name = columnName,
                    ColOrder = columnOrder
                };
                _db.TodoColumns.Add(column);
                await _db.SaveChangesAsync();
            }

            var incomingTasks = colEl.GetProperty("tasks").EnumerateArray().ToList();
            var incomingTaskIds = incomingTasks.Select(t => t.GetProperty("id").GetString()!).ToHashSet();
            var existingTasksByTaskId = column.Tasks.ToDictionary(t => t.TaskId);

            foreach (var taskEl in incomingTasks)
            {
                var taskId = taskEl.GetProperty("id").GetString()!;
                var title = taskEl.GetProperty("title").GetString()!;
                var description = taskEl.TryGetProperty("description", out var d) ? d.GetString() ?? "" : "";
                var order = taskEl.GetProperty("order").GetInt32();
                DateTime? createdAt = taskEl.TryGetProperty("createdAt", out var ca) && ca.ValueKind != JsonValueKind.Null
                    ? ca.GetDateTime() : null;
                DateTime? updatedAt = taskEl.TryGetProperty("updatedAt", out var ua) && ua.ValueKind != JsonValueKind.Null
                    ? ua.GetDateTime() : null;

                TodoTask task;
                if (existingTasksByTaskId.TryGetValue(taskId, out var existingTask))
                {
                    task = existingTask;
                    task.Title = title;
                    task.Description = description;
                    task.TaskOrder = order;
                    task.UpdatedAt = updatedAt;
                    // Remove all existing assignees and re-insert
                    _db.TodoTaskAssignees.RemoveRange(task.Assignees);
                }
                else
                {
                    task = new TodoTask
                    {
                        TodoColumnId = column.Id,
                        TaskId = taskId,
                        Title = title,
                        Description = description,
                        TaskOrder = order,
                        CreatedAt = createdAt,
                        UpdatedAt = updatedAt
                    };
                    _db.TodoTasks.Add(task);
                    await _db.SaveChangesAsync();
                }

                if (taskEl.TryGetProperty("assignees", out var assigneesEl))
                {
                    foreach (var assigneeEl in assigneesEl.EnumerateArray())
                    {
                        _db.TodoTaskAssignees.Add(new TodoTaskAssignee
                        {
                            TodoTaskId = task.Id,
                            AssigneeId = assigneeEl.GetProperty("id").GetString()!,
                            AssigneeName = assigneeEl.GetProperty("name").GetString()!
                        });
                    }
                }
            }

            // Delete tasks no longer in this column
            _db.TodoTasks.RemoveRange(column.Tasks.Where(t => !incomingTaskIds.Contains(t.TaskId)));
        }

        // Delete columns no longer in the board (cascade deletes tasks + assignees)
        _db.TodoColumns.RemoveRange(board.Columns.Where(c => !incomingColumnIds.Contains(c.ColumnId)));

        await _db.SaveChangesAsync();
    }

    public async Task DeleteAsync(string boardId, string widgetId)
    {
        var board = await _db.TodoBoards
            .Include(b => b.Columns)
                .ThenInclude(c => c.Tasks)
                    .ThenInclude(t => t.Assignees)
            .FirstOrDefaultAsync(b => b.BoardId == boardId && b.WidgetId == widgetId);

        if (board == null) return;

        foreach (var column in board.Columns)
        {
            foreach (var task in column.Tasks)
            {
                _db.TodoTaskAssignees.RemoveRange(task.Assignees);
            }
            _db.TodoTasks.RemoveRange(column.Tasks);
        }
        _db.TodoColumns.RemoveRange(board.Columns);
        _db.TodoBoards.Remove(board);

        await _db.SaveChangesAsync();
    }
}
