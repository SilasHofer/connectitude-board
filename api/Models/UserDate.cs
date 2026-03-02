namespace Api.Models
{
    public class UserDate
    {
        public string UserName { get; set; } = null!;
        public int StandupId { get; set; }
        public byte? IsPresent { get; set; }

        public User User { get; set; } = null!;
        public Standup Standup { get; set; } = null!;
    }
}
