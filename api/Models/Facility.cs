using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Api.Models
{
    public class Facility
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }

        [Required]
        public string Name { get; set; } = null!;

            public int? CompanyId { get; set; }
            [System.Text.Json.Serialization.JsonIgnore]
            public Company? Company { get; set; }

        public ICollection<Room> Rooms { get; set; } = new List<Room>();
    }
}