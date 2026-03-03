using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Api.Models
{
    public class GreenCrossEntry
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }
        public int CompanyId { get; set; }
        public DateTime Date { get; set; }
        public int Safety { get; set; }
        public string Description { get; set; } = string.Empty;
        public int WidgetGreenCrossId { get; set; }
        public WidgetGreenCross WidgetGreenCross { get; set; } = null!;
    }
}
