namespace Api.Models
{
    public class Widget
    {
        public string Id { get; set; } = string.Empty;
        public string BoardLayoutName { get; set; } = string.Empty;
        public string? Type { get; set; }
        public float PosX { get; set; }
        public float PosY { get; set; }
        public float Width { get; set; }
        public float Height { get; set; }

        public BoardLayout BoardLayout { get; set; } = null!;
    }
}
