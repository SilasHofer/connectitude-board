using System.Text.Json.Serialization;

namespace Api.Services.AI.Models
{
    /// <summary>
    /// The direct response deserialized from the AI model (Ollama/Azure OpenAI).
    /// This wrapper captures the structured JSON the LLM produces before orchestrator processing.
    ///
    /// The model responds with this exact shape:
    /// {
    ///   "requiresClarification": bool,
    ///   "clarificationQuestion": string | null,
    ///   "actions": [ { ...AiParsedAction... } ]
    /// }
    ///
    /// This is the first deserialization target — not List&lt;AiParsedAction&gt; directly.
    /// </summary>
    public record AiModelResponse(
        [property: JsonPropertyName("requiresClarification")]
        bool RequiresClarification,

        [property: JsonPropertyName("clarificationQuestion")]
        string? ClarificationQuestion,

        [property: JsonPropertyName("actions")]
        List<AiParsedAction>? Actions
    )
    {
        /// <summary>
        /// Returns Actions with null safety.
        /// </summary>
        public List<AiParsedAction> GetActions() => Actions ?? new();
    }
}
