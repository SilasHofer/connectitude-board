namespace Api.Models
{
    public class Standup
    {
        public int Id { get; set; }
        public ICollection<UserDate> UserDates { get; set; } = new List<UserDate>();
        public ICollection<LogEntry> LogEntries { get; set; } = new List<LogEntry>();
    }
}
