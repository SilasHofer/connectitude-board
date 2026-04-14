namespace Api.Models;

public class TodoColumn
{
    public int Id { get; set; }
    public int TodoBoardId { get; set; }
    public string ColumnId { get; set; } = null!;
    public string Name { get; set; } = null!;
    public int ColOrder { get; set; }

    public TodoBoard Board { get; set; } = null!;
    public ICollection<TodoTask> Tasks { get; set; } = new List<TodoTask>();
}
