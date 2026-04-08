using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Api.Models
{
    public class Board
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }

        [Required]
        public string Name { get; set; } = null!;

            public int RoomId { get; set; }
            [System.Text.Json.Serialization.JsonIgnore]
            public Room? Room { get; set; }

        // [System.Text.Json.Serialization.JsonPropertyName("layouts")]
        public ICollection<Layout> Layouts { get; set; } = new List<Layout>();
    }
}