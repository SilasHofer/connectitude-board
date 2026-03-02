using System.Collections.Generic;

namespace Api.Models
{
    public class BoardLayout
    {
        public string Name { get; set; } = null!;

        public string CompanyName { get; set; } = string.Empty;
        public Company Company { get; set; } = null!;

        public ICollection<Widget> Widgets { get; set; } = new List<Widget>();
    }
}
