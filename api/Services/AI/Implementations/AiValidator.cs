using Api.Models;
using Api.Services.AI.Abstractions;
using Api.Services.AI.Models;

namespace Api.Services.AI.Implementations
{
    /// <summary>
    /// Validates AI-parsed actions before they are applied to the layout.
    ///
    /// Validation strategy:
    ///   - For "create": validate widget type exists in catalog, fill defaults for required/optional inputs.
    ///   - For "update"/"move"/"resize"/"delete": deterministically resolve the target widget.
    ///   - For any action: validate position/size within grid constraints.
    ///   - Return clarification if anything is ambiguous or missing.
    ///
    /// Widget resolution order (for update/move/resize/delete):
    ///   1. Explicit widgetId → direct lookup
    ///   2. Exact widgetType match → unique match in layout
    ///   3. widgetName matched against type, catalog label, and aliases
    ///   4. Clarification if 0 matches or >1 matches
    /// </summary>
    public class AiValidator : IAiValidator
    {
        private const int GridColumns = 20;

        public ValidationResult Validate(
            AiParsedAction action,
            Layout layout,
            IWidgetCatalog catalog)
        {
            var securityBlock = AiSecurityGuard.GetBlockedActionReason(action);
            if (securityBlock != null)
                return ValidationResult.Fail(securityBlock);

            if (!action.IsValidType())
                return ValidationResult.Fail($"Unknown action type: '{action.Type}'.");

            return action.Type switch
            {
                "create" => ValidateCreate(action, layout, catalog),
                "update" => ValidateUpdate(action, layout, catalog),
                "move" => ValidateTargetedAction(action, layout, catalog, requireInputs: false),
                "resize" => ValidateResize(action, layout, catalog),
                "delete" => ValidateTargetedAction(action, layout, catalog, requireInputs: false),
                _ => ValidationResult.Fail($"Unsupported action type: '{action.Type}'.")
            };
        }

        private ValidationResult ValidateUpdate(
            AiParsedAction action, Layout layout, IWidgetCatalog catalog)
        {
            var target = ValidateTargetedAction(action, layout, catalog, requireInputs: false);
            if (!target.IsValid)
                return target;

            var hasInputs = action.Inputs != null && action.Inputs.Count > 0;
            var hasComment = !string.IsNullOrWhiteSpace(action.Comment);

            if (!hasInputs && !hasComment)
            {
                return ValidationResult.Clarify(
                    "What would you like to update? Provide input values and/or a comment.");
            }

            return target;
        }

        private ValidationResult ValidateCreate(AiParsedAction action, Layout layout, IWidgetCatalog catalog)
        {
            // Widget type is mandatory for create
            if (string.IsNullOrWhiteSpace(action.WidgetType))
            {
                // Try resolving from widgetName
                if (!string.IsNullOrWhiteSpace(action.WidgetName))
                {
                    var resolved = catalog.ResolveByNameOrAlias(action.WidgetName);
                    if (resolved != null)
                    {
                        // Mutation: set the resolved type on the action (it came as widgetName only)
                        return ValidateCreateWithEntry(action, layout, resolved);
                    }
                }

                return ValidationResult.Clarify(
                    "What type of widget would you like to create? " +
                    $"Available types: {FormatAvailableTypes(catalog)}");
            }

            // Direct type lookup
            var entry = catalog.Get(action.WidgetType);
            if (entry == null)
            {
                // Try alias resolution
                entry = catalog.ResolveByNameOrAlias(action.WidgetType);
                if (entry == null)
                {
                    return ValidationResult.Clarify(
                        $"'{action.WidgetType}' is not a supported widget type. " +
                        $"Available types: {FormatAvailableTypes(catalog)}");
                }
            }

            return ValidateCreateWithEntry(action, layout, entry);
        }

        private ValidationResult ValidateCreateWithEntry(AiParsedAction action, Layout layout, WidgetCatalogEntry entry)
        {
            var errors = new List<string>();
            var inputs = action.Inputs ?? new Dictionary<string, object>();

            // Check required inputs (skip those with defaults — they'll be filled in)
            foreach (var req in entry.RequiredInputs)
            {
                if (!inputs.ContainsKey(req.Key) && req.DefaultValue == null)
                {
                    errors.Add($"Required input '{req.Key}' ({req.Description}) is missing for {entry.Label}.");
                }
            }

            if (errors.Count > 0)
            {
                return ValidationResult.Clarify(string.Join(" ", errors));
            }

            // Validate position/size if explicit
            if (action.Position != null)
            {
                var posErrors = ValidatePositionBounds(action.Position);
                if (posErrors.Count > 0)
                    return ValidationResult.Fail(posErrors);
            }

            return ValidationResult.Ok();
        }

        private ValidationResult ValidateTargetedAction(
            AiParsedAction action, Layout layout, IWidgetCatalog catalog, bool requireInputs)
        {
            var widget = ResolveTargetWidget(action, layout, catalog);
            if (widget == null)
            {
                return BuildWidgetResolutionClarification(action, layout, catalog);
            }

            if (requireInputs && (action.Inputs == null || action.Inputs.Count == 0))
            {
                return ValidationResult.Clarify(
                    $"What inputs would you like to update on the {widget.Type} widget?");
            }

            return ValidationResult.Ok(widget);
        }

        private ValidationResult ValidateResize(AiParsedAction action, Layout layout, IWidgetCatalog catalog)
        {
            var widget = ResolveTargetWidget(action, layout, catalog);
            if (widget == null)
                return BuildWidgetResolutionClarification(action, layout, catalog);

            // Must have at least width or height specified
            var hasWidth = action.Position?.Width != null;
            var hasHeight = action.Position?.Height != null;
            var hasSemantic = !string.IsNullOrWhiteSpace(action.SemanticPosition);

            if (!hasWidth && !hasHeight && !hasSemantic)
            {
                return ValidationResult.Clarify(
                    $"What size should the {widget.Type} widget be? " +
                    "Provide width and/or height, or say 'wider', 'taller', 'smaller', etc.");
            }

            if (action.Position != null)
            {
                if (action.Position.Width is <= 0)
                    return ValidationResult.Fail("Width must be greater than 0.");
                if (action.Position.Height is <= 0)
                    return ValidationResult.Fail("Height must be greater than 0.");
                if (action.Position.Width > GridColumns)
                    return ValidationResult.Fail($"Width cannot exceed {GridColumns} columns.");
            }

            return ValidationResult.Ok(widget);
        }

        /// <summary>
        /// Deterministic widget resolution:
        ///   1. Explicit widgetId → direct lookup
        ///   2. Exact widgetType match → unique match in layout
        ///   3. widgetName matched against type, catalog label, and aliases
        ///   4. null if ambiguous or not found
        /// </summary>
        private Widget? ResolveTargetWidget(AiParsedAction action, Layout layout, IWidgetCatalog catalog)
        {
            var widgets = layout.Widgets?.ToList() ?? new List<Widget>();
            if (widgets.Count == 0) return null;

            // 1. Explicit widget ID
            if (action.WidgetId.HasValue)
                return widgets.FirstOrDefault(w => w.Id == action.WidgetId.Value);

            // 2. Exact widget type match
            if (!string.IsNullOrWhiteSpace(action.WidgetType))
            {
                var byType = widgets.Where(w =>
                    (w.Type ?? "").Equals(action.WidgetType, StringComparison.OrdinalIgnoreCase)).ToList();
                if (byType.Count == 1) return byType[0];

                // If the LLM provided a type that's really an alias, resolve it
                var catalogEntry = catalog.ResolveByNameOrAlias(action.WidgetType);
                if (catalogEntry != null)
                {
                    var byResolved = widgets.Where(w =>
                        (w.Type ?? "").Equals(catalogEntry.Type, StringComparison.OrdinalIgnoreCase)).ToList();
                    if (byResolved.Count == 1) return byResolved[0];
                }
            }

            // 3. widgetName: match against type strings, catalog labels, and aliases
            if (!string.IsNullOrWhiteSpace(action.WidgetName))
            {
                return ResolveByWidgetName(action.WidgetName, widgets, catalog);
            }

            return null;
        }

        private Widget? ResolveByWidgetName(string widgetName, List<Widget> widgets, IWidgetCatalog catalog)
        {
            var normalized = widgetName.Trim().ToLowerInvariant();

            // Try resolving via catalog aliases first → get canonical type → match in layout
            var catalogEntry = catalog.ResolveByNameOrAlias(normalized);
            if (catalogEntry != null)
            {
                var matches = widgets.Where(w =>
                    (w.Type ?? "").Equals(catalogEntry.Type, StringComparison.OrdinalIgnoreCase)).ToList();
                if (matches.Count == 1) return matches[0];
                if (matches.Count > 1) return null; // ambiguous
            }

            // Fallback: substring match on widget type
            var substringMatches = widgets.Where(w =>
                (w.Type ?? "").Contains(normalized, StringComparison.OrdinalIgnoreCase)).ToList();
            if (substringMatches.Count == 1) return substringMatches[0];

            return null;
        }

        private ValidationResult BuildWidgetResolutionClarification(
            AiParsedAction action, Layout layout, IWidgetCatalog catalog)
        {
            var widgets = layout.Widgets?.ToList() ?? new List<Widget>();

            if (widgets.Count == 0)
                return ValidationResult.Clarify("This layout has no widgets to modify.");

            // Build a description of what's on the layout
            var widgetDescriptions = widgets.Select(w =>
            {
                var entry = catalog.Get(w.Type ?? "");
                var label = entry?.Label ?? w.Type ?? "Unknown";
                return $"ID {w.Id}: {label} at ({w.PosX}, {w.PosY})";
            });

            var reference = action.WidgetName ?? action.WidgetType ?? "the widget";

            // Check if there are multiple matches (ambiguity)
            var possibleType = action.WidgetType ?? action.WidgetName;
            if (!string.IsNullOrWhiteSpace(possibleType))
            {
                var catalogEntry = catalog.ResolveByNameOrAlias(possibleType);
                if (catalogEntry != null)
                {
                    var matches = widgets.Where(w =>
                        (w.Type ?? "").Equals(catalogEntry.Type, StringComparison.OrdinalIgnoreCase)).ToList();
                    if (matches.Count > 1)
                    {
                        return ValidationResult.Clarify(
                            $"There are {matches.Count} '{catalogEntry.Label}' widgets on this layout. " +
                            $"Which one? {string.Join("; ", matches.Select(m => $"ID {m.Id} at ({m.PosX}, {m.PosY})"))}");
                    }
                }
            }

            return ValidationResult.Clarify(
                $"Could not find '{reference}' on this layout. " +
                $"Current widgets: {string.Join("; ", widgetDescriptions)}");
        }

        private List<string> ValidatePositionBounds(PositionData pos)
        {
            var errors = new List<string>();
            if (pos.PosX < 0) errors.Add("posX must be >= 0.");
            if (pos.PosY < 0) errors.Add("posY must be >= 0.");
            if (pos.Width is <= 0) errors.Add("width must be > 0.");
            if (pos.Height is <= 0) errors.Add("height must be > 0.");
            if (pos.Width > GridColumns) errors.Add($"width cannot exceed {GridColumns} columns.");
            if (pos.PosX + (pos.Width ?? 0) > GridColumns)
                errors.Add($"Widget would extend past the grid ({GridColumns} columns).");
            return errors;
        }

        private static string FormatAvailableTypes(IWidgetCatalog catalog)
        {
            return string.Join(", ", catalog.GetAll().Select(e => $"{e.Label} ({e.Type})"));
        }
    }
}
