using Api.Models;
using Api.Services.AI.Models;

namespace Api.Services.AI.Abstractions
{
    /// <summary>
    /// Validates AI-parsed actions against the widget catalog, layout state, and grid constraints
    /// before they are applied. Returns structured validation results with clarification questions
    /// when actions are incomplete or ambiguous.
    /// </summary>
    public interface IAiValidator
    {
        /// <summary>
        /// Validates a single parsed action against the current layout and catalog.
        /// May mutate the action in-place to fill defaults or resolve widget references.
        /// </summary>
        ValidationResult Validate(
            AiParsedAction action,
            Layout layout,
            IWidgetCatalog catalog);
    }

    /// <summary>
    /// Result of validating one AI action.
    /// </summary>
    public record ValidationResult(
        bool IsValid,
        List<string> Errors,
        bool RequiresClarification,
        string? ClarificationQuestion,
        /// <summary>
        /// For update/move/resize/delete: the resolved target widget, or null if unresolved.
        /// </summary>
        Widget? ResolvedWidget
    )
    {
        public static ValidationResult Ok(Widget? resolvedWidget = null) =>
            new(true, new(), false, null, resolvedWidget);

        public static ValidationResult Clarify(string question) =>
            new(false, new(), true, question, null);

        public static ValidationResult Fail(string error) =>
            new(false, new() { error }, false, null, null);

        public static ValidationResult Fail(List<string> errors) =>
            new(false, errors, false, null, null);
    }
}
