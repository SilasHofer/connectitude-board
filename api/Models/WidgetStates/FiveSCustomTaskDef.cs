namespace Api.Models;

public class FiveSCustomTaskDef
{
    public int Id { get; set; }
    public int AuditItemId { get; set; }
    public string TaskDefId { get; set; } = null!;
    public string Name { get; set; } = null!;
    public string Category { get; set; } = null!;
    public int TaskOrder { get; set; }
    public int Score { get; set; }

    public FiveSCustomAuditItem AuditItem { get; set; } = null!;
}
