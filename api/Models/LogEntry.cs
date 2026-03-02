namespace Api.Models
{
    public class LogEntry
    {
        public int StandupId { get; set; }
        public string? Description { get; set; }

        public Standup Standup { get; set; } = null!;
    }
}
