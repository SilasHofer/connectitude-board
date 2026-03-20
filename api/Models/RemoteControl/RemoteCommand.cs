namespace Api.Models.RemoteControl;

/// <summary>
/// A command sent from the mobile controller to the board.
/// </summary>
public class RemoteCommand
{
    public string Type { get; set; } = string.Empty;
    public Dictionary<string, object>? Payload { get; set; }
}

/// <summary>
/// State update sent from the board to the mobile controller.
/// </summary>
public class BoardStateUpdate
{
    public string? CurrentLayoutId { get; set; }
    public string? CurrentLayoutName { get; set; }
    public List<LayoutSummary> AvailableLayouts { get; set; } = [];
    public List<WidgetSummary> Widgets { get; set; } = [];
}

public class LayoutSummary
{
    public string Id { get; set; } = string.Empty;
    public string? Name { get; set; }
}

public class WidgetSummary
{
    public string Id { get; set; } = string.Empty;
    public string? Type { get; set; }
    public string? Label { get; set; }
}
