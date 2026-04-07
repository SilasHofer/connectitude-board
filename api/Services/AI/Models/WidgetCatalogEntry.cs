namespace Api.Services.AI.Models
{
    /// <summary>
    /// Describes a supported widget type for AI prompting, validation, and default creation.
    /// Each entry must correspond to an actual widget type renderable by the Angular frontend
    /// (i.e., present in LayoutRendererService.componentMap).
    /// </summary>
    public record WidgetCatalogEntry(
        string Type,
        string Label,
        int DefaultWidth,
        int DefaultHeight,
        List<InputDefinition> RequiredInputs,
        List<InputDefinition> OptionalInputs,
        string Description,
        List<string> Aliases
    );

    /// <summary>
    /// Defines a single input key for a widget type.
    /// Used for AI prompting (tells the LLM what keys exist),
    /// validation (checks required keys are present),
    /// and default filling (supplies default values for optional keys).
    /// </summary>
    public record InputDefinition(
        string Key,
        string ValueType,  // "string", "number", "boolean"
        string Description,
        object? DefaultValue
    );
}
