namespace Api.Models;

public class FiveSAuditItem
{
    public int Id { get; set; }
    public string BoardId { get; set; } = null!;
    public string WidgetId { get; set; } = null!;
    public string ItemId { get; set; } = null!;
    public string Area { get; set; } = null!;
    public string? Notes { get; set; }
    public DateTime Date { get; set; }
    public int SortScore { get; set; }
    public int SetInOrderScore { get; set; }
    public int ShineScore { get; set; }
    public int StandardizeScore { get; set; }
    public int SustainScore { get; set; }
}
