using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Api.Models
{
    public class UserDate
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }
        public int UserId { get; set; }
        public int StandupId { get; set; }
        public byte? IsPresent { get; set; }
        public User User { get; set; } = null!;
        public Standup Standup { get; set; } = null!;
    }
}
