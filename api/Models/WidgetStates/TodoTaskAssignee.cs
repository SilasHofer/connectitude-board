namespace Api.Models;

public class TodoTaskAssignee
{
    public int Id { get; set; }
    public int TodoTaskId { get; set; }
    public string AssigneeId { get; set; } = null!;
    public string AssigneeName { get; set; } = null!;

    public TodoTask Task { get; set; } = null!;
}
