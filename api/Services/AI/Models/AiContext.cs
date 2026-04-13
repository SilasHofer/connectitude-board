using Api.Models;

namespace Api.Services.AI.Models
{
    /// <summary>
    /// Compact context assembled at runtime and injected into the AI prompt.
    /// Contains only what the LLM needs to interpret a command: current layout state,
    /// the widget catalog, and the user's command. Never dump raw DB data here.
    /// </summary>
    public class AiContext
    {
        /// <summary>
        /// Name of the layout being modified.
        /// </summary>
        public string LayoutName { get; set; } = string.Empty;

        /// <summary>
        /// Database ID of the layout.
        /// </summary>
        public int LayoutId { get; set; }

        /// <summary>
        /// Existing widgets on the layout (compact representation for prompt).
        /// </summary>
        public List<ExistingWidgetInfo> ExistingWidgets { get; set; } = new();

        /// <summary>
        /// Available widget types the AI may reference.
        /// </summary>
        public IReadOnlyList<WidgetCatalogEntry> Catalog { get; set; } = Array.Empty<WidgetCatalogEntry>();

        /// <summary>
        /// The raw user command to interpret.
        /// </summary>
        public string UserCommand { get; set; } = string.Empty;
    }

    /// <summary>
    /// Compact representation of an existing widget on a layout, used in AI prompt context.
    /// </summary>
    public record ExistingWidgetInfo(
        int Id,
        string? Type,
        string? Label,
        float PosX,
        float PosY,
        float Width,
        float Height,
        string? ContentSummary
    );
}
