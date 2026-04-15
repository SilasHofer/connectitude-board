namespace Api.Models;

public class TodoTask
{
    public int Id { get; set; }
    public int TodoColumnId { get; set; }
    public string TaskId { get; set; } = null!;
    public string Title { get; set; } = null!;
    public string Description { get; set; } = "";
    public int TaskOrder { get; set; }
    public DateTime? CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    public TodoColumn Column { get; set; } = null!;
    public ICollection<TodoTaskAssignee> Assignees { get; set; } = new List<TodoTaskAssignee>();
}
