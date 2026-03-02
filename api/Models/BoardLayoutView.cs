namespace Api.Models
{
    public class BoardLayoutView
    {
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
