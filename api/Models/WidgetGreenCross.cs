namespace Api.Models
{
    public class WidgetGreenCross
    {
        public string CompanyName { get; set; } = string.Empty;

        public float PosX { get; set; }
        public float PosY { get; set; }

        public bool Exists { get; set; }

        public Company Company { get; set; } = null!;
    }
}
