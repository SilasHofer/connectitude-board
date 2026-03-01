namespace Api.Models
{
    public class Widget
    {
        public int Id { get; set; }
        public string? BoardLayoutName { get; set; }
        public BoardLayout? BoardLayout { get; set; }
        public ICollection<WidgetInput> WidgetInputs { get; set; } = new List<WidgetInput>();
    }
}
