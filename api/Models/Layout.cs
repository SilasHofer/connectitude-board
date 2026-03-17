using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Api.Models
{
    public class Layout
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }
        public string Name { get; set; } = null!;

        public int? BoardId { get; set; }
        public Board? Board { get; set; }

        public ICollection<Widget> Widgets { get; set; } = new List<Widget>();
    }
}
