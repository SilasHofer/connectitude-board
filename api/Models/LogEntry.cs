namespace Api.Models
{
    public class LogEntry
    {
        public int StandupId { get; set; }
        public string Description { get; set; } = null!;
        public Standup? Standup { get; set; }
    }
}
