using System.Text.Json.Serialization;
using static api.Controllers.LayoutController;

namespace Api.Services.AI.Models
{
    /// <summary>
    /// The final response returned by POST /api/ai/interpret.
    /// Contains both a user-facing message and a machine-readable action list,
    /// plus the full updated LayoutDto for the frontend to reload.
    /// </summary>
    public record AiCommandResponse(
        [property: JsonPropertyName("message")]
        string Message,

        [property: JsonPropertyName("success")]
        bool Success,

        [property: JsonPropertyName("requiresClarification")]
        bool RequiresClarification,

        [property: JsonPropertyName("clarificationQuestion")]
        string? ClarificationQuestion,

        [property: JsonPropertyName("actions")]
        List<AiParsedAction> Actions,

        [property: JsonPropertyName("updatedLayout")]
        LayoutDto? UpdatedLayout
    );
}
