using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Api.Models
{
    public class BoardLayoutView
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }
        public string BoardLayoutName { get; set; } = string.Empty;
        public string? WidgetId { get; set; }
        public string? WidgetType { get; set; }
        public float? PosX { get; set; }
        public float? PosY { get; set; }
        public float? Width { get; set; }
        public float? Height { get; set; }
        public string? WidgetInputKey { get; set; }
        public string? WidgetInputValue { get; set; }
    }
}
