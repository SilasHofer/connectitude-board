namespace Api.Models
{
    public class BoardLayout
    {
        public string Name { get; set; } = null!;
        public ICollection<Widget> Widgets { get; set; } = new List<Widget>();
    }
}
