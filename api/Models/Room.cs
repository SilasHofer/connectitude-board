using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Api.Models
{
    public class Room
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }

        [Required]
        public string Name { get; set; } = null!;

            public int FacilityId { get; set; }
            [System.Text.Json.Serialization.JsonIgnore]
            public Facility? Facility { get; set; }

        public ICollection<Board> Boards { get; set; } = new List<Board>();
    }
}