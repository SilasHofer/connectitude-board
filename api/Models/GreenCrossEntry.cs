using System;

namespace Api.Models
{
    public class GreenCrossEntry
    {
        public string CompanyName { get; set; } = string.Empty;

        public DateTime Date { get; set; }

        public int Safety { get; set; }

        public string Description { get; set; } = string.Empty;

        public WidgetGreenCross WidgetGreenCross { get; set; } = null!;
    }
}
