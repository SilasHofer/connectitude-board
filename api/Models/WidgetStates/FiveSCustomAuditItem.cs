namespace Api.Models;

public class FiveSCustomAuditItem
{
    public int Id { get; set; }
    public string BoardId { get; set; } = null!;
    public string WidgetId { get; set; } = null!;
    public string ItemId { get; set; } = null!;
    public string Area { get; set; } = null!;
    public string? Notes { get; set; }
    public DateTime Date { get; set; }

    public ICollection<FiveSCustomTaskDef> TaskDefs { get; set; } = new List<FiveSCustomTaskDef>();
}
