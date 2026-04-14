namespace Api.Models;

public class AttendanceConfig
{
    public int Id { get; set; }
    public string BoardId { get; set; } = null!;
    public string WidgetId { get; set; } = null!;
    public DateTime StartMonday { get; set; }
    public int DaysPerWeek { get; set; } = 5;
}
