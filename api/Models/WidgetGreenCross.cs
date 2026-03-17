using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Api.Models
{
    public class WidgetGreenCross : ISqcdpWidget
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }
        public int CompanyId { get; set; }
        public float PosX { get; set; }
        public float PosY { get; set; }
        public bool Exists { get; set; }
        public string? Comments { get; set; }
        public Company Company { get; set; } = null!;
    }
}
