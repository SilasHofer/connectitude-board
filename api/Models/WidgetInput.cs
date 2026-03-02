namespace Api.Models
{
    public class WidgetInput
    {
        public string Id { get; set; } = string.Empty;

        public string Widget_ID { get; set; } = string.Empty;
        public string Key { get; set; } = string.Empty;
        public string Value { get; set; } = string.Empty;

        public Widget Widget { get; set; } = null!;
    }
}
