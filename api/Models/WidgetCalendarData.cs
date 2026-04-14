using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Api.Models
{
    public class WidgetCalendarData
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }
        public string BoardId { get; set; } = string.Empty;
        public string WidgetId { get; set; } = string.Empty;
        public DateTime Date { get; set; }
        public string Value { get; set; } = string.Empty;
        public string? Comment { get; set; }
    }
}
