namespace Api.Models;

public class TodoBoard
{
    public int Id { get; set; }
    public string BoardId { get; set; } = null!;
    public string WidgetId { get; set; } = null!;
    public string Name { get; set; } = "My Todo Board";

    public ICollection<TodoColumn> Columns { get; set; } = new List<TodoColumn>();
}
