namespace Api.Models.RemoteControl;

/// <summary>
/// Represents an active remote-control session linking a board display to a mobile controller.
/// </summary>
public class RemoteSession
{
    public string SessionId { get; set; } = string.Empty;
    public string? BoardConnectionId { get; set; }
    public string? ControllerConnectionId { get; set; }
    public string? CurrentLayoutId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; }
    public bool IsActive => DateTime.UtcNow < ExpiresAt;
}
