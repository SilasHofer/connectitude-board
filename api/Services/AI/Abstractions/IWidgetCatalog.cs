using Api.Services.AI.Models;

namespace Api.Services.AI.Abstractions
{
    /// <summary>
    /// Canonical registry of supported widget types.
    /// Used for AI prompt context, action validation, and default value resolution.
    /// Must stay aligned with the frontend's LayoutRendererService.componentMap.
    /// </summary>
    public interface IWidgetCatalog
    {
        /// <summary>
        /// Returns all supported widget types.
        /// </summary>
        IReadOnlyList<WidgetCatalogEntry> GetAll();

        /// <summary>
        /// Returns a widget catalog entry by exact type string, or null if not found.
        /// </summary>
        WidgetCatalogEntry? Get(string type);

        /// <summary>
        /// Returns true if the given type string is a supported widget type.
        /// </summary>
        bool Exists(string type);

        /// <summary>
        /// Attempts to resolve a widget type from a natural language name or alias.
        /// For example, "quality" might resolve to "calendar-quality",
        /// "attendance" might resolve to "three-week-attendance".
        /// Returns null if no match or ambiguous.
        /// </summary>
        WidgetCatalogEntry? ResolveByNameOrAlias(string nameOrAlias);
    }
}
