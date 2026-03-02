namespace Api.Models
{
    public class WidgetQuality
    {
        public string CompanyName { get; set; } = string.Empty;

        public float PosX { get; set; }
        public float PosY { get; set; }

        public bool Exists { get; set; }

        public Company Company { get; set; } = null!;
    }
}
