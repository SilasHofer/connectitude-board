using System.Collections.Generic;

namespace Api.Models
{
    public class WorkTask
    {
        public string Name { get; set; } = null!;
        public string? Description { get; set; }

        public ICollection<Operator> Operators { get; set; } = new List<Operator>();
    }
}
