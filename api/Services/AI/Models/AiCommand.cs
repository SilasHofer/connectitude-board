using System.Text.Json.Serialization;

namespace Api.Services.AI.Models
{
    /// <summary>
    /// Request model for /api/ai/interpret endpoint.
    /// User provides a natural language command targeting a specific layout.
    /// </summary>
    public record AiCommand(
        [property: JsonPropertyName("layoutName")]
        string LayoutName,

        [property: JsonPropertyName("command")]
        string Command,

        [property: JsonPropertyName("context")]
        AiCommandContext? Context
    );

    /// <summary>
    /// Optional context for the AI command (e.g., which facility/board the layout belongs to).
    /// </summary>
    public record AiCommandContext(
        [property: JsonPropertyName("boardId")]
        int? BoardId,

        [property: JsonPropertyName("facilityId")]
        int? FacilityId
    );
}
