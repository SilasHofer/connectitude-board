using System.Collections.Generic;

namespace Api.Models
{
    public class Company
    {
        public string Name { get; set; } = null!;

        public ICollection<BoardLayout> BoardLayouts { get; set; } = new List<BoardLayout>();
    }
}
