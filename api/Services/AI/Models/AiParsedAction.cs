using System.Text.Json.Serialization;

namespace Api.Services.AI.Models
{
    /// <summary>
    /// A single action parsed from the AI model's response.
    /// Represents a widget operation: create, update, move, resize, or delete.
    /// </summary>
    public record AiParsedAction(
        [property: JsonPropertyName("type")]
        string Type,  // "create", "update", "move", "resize", "delete"

        [property: JsonPropertyName("widgetType")]
        string? WidgetType,  // e.g., "produced-units", "calendar-quality" (for create)

        [property: JsonPropertyName("widgetId")]
        int? WidgetId,  // Explicit widget ID (for update/move/resize/delete)

        [property: JsonPropertyName("widgetName")]
        string? WidgetName,  // Natural language reference: "quality widget", "the alarm"

        [property: JsonPropertyName("comment")]
        string? Comment,  // Optional widget comment/description

        [property: JsonPropertyName("inputs")]
        Dictionary<string, object>? Inputs,  // Widget configuration key-value pairs

        [property: JsonPropertyName("semanticPosition")]
        string? SemanticPosition,  // "top_right", "below_quality", "next_to_cost", etc.

        [property: JsonPropertyName("position")]
        PositionData? Position  // Explicit absolute coordinates (if user provided them)
    )
    {
        /// <summary>
        /// Validates that the action has a recognizable type.
        /// </summary>
        public bool IsValidType() =>
            Type switch
            {
                "create" or "update" or "move" or "resize" or "delete" => true,
                _ => false
            };

        /// <summary>
        /// For create, widgetType is required. For others, we resolve the target widget.
        /// </summary>
        public bool IsCreateAction() => Type == "create";
    }

    /// <summary>
    /// Position data for a widget: absolute coordinates or size.
    /// May be partially populated depending on the action.
    /// </summary>
    public record PositionData(
        [property: JsonPropertyName("posX")] float? PosX,
        [property: JsonPropertyName("posY")] float? PosY,
        [property: JsonPropertyName("width")] float? Width,
        [property: JsonPropertyName("height")] float? Height
    );
}
