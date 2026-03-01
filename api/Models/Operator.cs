namespace Api.Models
{
    public class Operator
    {
        public string Name { get; set; } = null!;
        public string? CurrentTaskName { get; set; }
        public WorkTask? CurrentTask { get; set; }
    }
}
