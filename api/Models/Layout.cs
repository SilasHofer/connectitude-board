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

        // The unique key used for routing/storing layouts in the API.
        public string Name { get; set; } = null!;

        public int? BoardId { get; set; }
        public Board? Board { get; set; }
        // User-facing display name (optional). Stored in DB so UI can fetch it reliably.
        public string DisplayName { get; set; } = string.Empty;


        public ICollection<Widget> Widgets { get; set; } = new List<Widget>();
    }
}
