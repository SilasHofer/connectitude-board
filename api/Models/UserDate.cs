namespace Api.Models
{
    public class UserDate
    {
        public string UserName { get; set; } = null!;
        public int StandupId { get; set; }
        public User? User { get; set; }
        public Standup? Standup { get; set; }
    }
}
