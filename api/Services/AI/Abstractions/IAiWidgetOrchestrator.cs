using Api.Services.AI.Models;

namespace Api.Services.AI.Abstractions
{
    /// <summary>
    /// Core orchestration service for AI widget management.
    /// Accepts a natural language command, interprets it via Semantic Kernel,
    /// validates the result, applies changes to the layout, and returns a structured response.
    /// </summary>
    public interface IAiWidgetOrchestrator
    {
        /// <summary>
        /// Interprets a natural language command and applies the resulting widget operation.
        /// </summary>
        /// <param name="request">The user's command and layout context.</param>
        /// <param name="ct">Cancellation token.</param>
        /// <returns>Structured response with success/failure, message, and updated layout.</returns>
        Task<AiCommandResponse> InterpretAndApplyAsync(
            AiCommand request,
            CancellationToken ct = default);
    }
}
