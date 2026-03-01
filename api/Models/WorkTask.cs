namespace Api.Models
{
    public class WorkTask
    {
        public string Name { get; set; } = null!;
        public ICollection<Operator> Operators { get; set; } = new List<Operator>();
    }
}
