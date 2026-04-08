namespace Api.Models;

public class AttendanceDay
{
    public int Id { get; set; }
    public int PersonId { get; set; }
    public DateOnly Date { get; set; }
    public string Status { get; set; } = null!;

    public AttendancePerson Person { get; set; } = null!;
}
