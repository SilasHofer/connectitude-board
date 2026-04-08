namespace Api.Models;

public class AttendancePerson
{
    public int Id { get; set; }
    public string BoardId { get; set; } = null!;
    public string WidgetId { get; set; } = null!;
    public string Name { get; set; } = null!;
    public string Role { get; set; } = null!;
    public string? Task { get; set; }
    public int PersonOrder { get; set; }

    public ICollection<AttendanceDay> Days { get; set; } = new List<AttendanceDay>();
}
