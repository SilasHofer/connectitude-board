using Api.Models;
using Api.Services.AI.Abstractions;
using Api.Services.AI.Models;

namespace Api.Services.AI.Implementations
{
    /// <summary>
    /// Resolves semantic position intents (e.g., "top_right", "below_quality") into
    /// concrete GridStack coordinates (posX, posY, width, height).
    ///
    /// The LLM should NOT produce absolute coordinates for phrases like "top right" —
    /// it produces a semantic intent string, and this class resolves it server-side.
    ///
    /// GridStack constraints (from DashboardComponent):
    ///   - 20 columns
    ///   - 55px cell height
    ///   - 16px margin
    ///   - Positions are non-negative
    /// </summary>
    public static class PositionResolver
    {
        private const int GridColumns = 20;

        /// <summary>
        /// Resolves a semantic position string to concrete coordinates.
        /// Falls back to "append at bottom-left" if the intent is unrecognized.
        /// </summary>
        public static (float PosX, float PosY, float Width, float Height) Resolve(
            string? semanticPosition,
            PositionData? explicitPosition,
            Layout layout,
            WidgetCatalogEntry? catalogEntry,
            IWidgetCatalog? catalog = null)
        {
            var widgets = layout.Widgets?.ToList() ?? new List<Widget>();
            var defaultW = (float)(catalogEntry?.DefaultWidth ?? 4);
            var defaultH = (float)(catalogEntry?.DefaultHeight ?? 5);

            // If the user/LLM provided explicit absolute coordinates, use them directly
            if (explicitPosition != null)
            {
                return Snap(
                    Math.Max(0, explicitPosition.PosX ?? 0),
                    Math.Max(0, explicitPosition.PosY ?? 0),
                    Math.Max(1, explicitPosition.Width ?? defaultW),
                    Math.Max(1, explicitPosition.Height ?? defaultH)
                );
            }

            // Default semantic position if none given
            if (string.IsNullOrWhiteSpace(semanticPosition))
                return Snap(0, GetNextYPosition(widgets), defaultW, defaultH);

            var intent = semanticPosition.Trim().ToLowerInvariant();

            // Named position intents
            if (TryResolveNamedPosition(intent, widgets, defaultW, defaultH, out var namedPos))
                return Snap(namedPos.PosX, namedPos.PosY, namedPos.Width, namedPos.Height);

            // Relative position intents: "below_<type>", "next_to_<type>", "right_of_<type>"
            if (TryResolveRelativePosition(intent, widgets, defaultW, defaultH, catalog, out var relPos))
                return Snap(relPos.PosX, relPos.PosY, relPos.Width, relPos.Height);

            // Fallback: append at bottom
            return Snap(0, GetNextYPosition(widgets), defaultW, defaultH);
        }

        /// <summary>
        /// Resolves position for a move operation, preserving the widget's existing size.
        /// </summary>
        public static (float PosX, float PosY) ResolveForMove(
            string? semanticPosition,
            PositionData? explicitPosition,
            Layout layout,
            Widget targetWidget,
            IWidgetCatalog? catalog = null)
        {
            var widgets = layout.Widgets?.ToList() ?? new List<Widget>();

            if (explicitPosition != null)
            {
                return (
                    MathF.Round(Math.Max(0, explicitPosition.PosX ?? targetWidget.PosX)),
                    MathF.Round(Math.Max(0, explicitPosition.PosY ?? targetWidget.PosY))
                );
            }

            if (string.IsNullOrWhiteSpace(semanticPosition))
                return (MathF.Round(targetWidget.PosX), MathF.Round(targetWidget.PosY));

            var intent = semanticPosition.Trim().ToLowerInvariant();

            // Simple directional moves — keep the other axis, move to the edge
            if (TryResolveDirectionalMove(intent, targetWidget, out var dirPos))
                return dirPos;

            if (TryResolveNamedPosition(intent, widgets, targetWidget.Width, targetWidget.Height, out var namedPos))
                return (MathF.Round(namedPos.PosX), MathF.Round(namedPos.PosY));

            if (TryResolveRelativePosition(intent, widgets, targetWidget.Width, targetWidget.Height, catalog, out var relPos))
                return (MathF.Round(relPos.PosX), MathF.Round(relPos.PosY));

            return (MathF.Round(targetWidget.PosX), MathF.Round(targetWidget.PosY));
        }

        /// <summary>
        /// Handles simple directional moves: "right", "left", "up", "down".
        /// Keeps the other axis unchanged, moves to the grid edge in the requested direction.
        /// Only used for move operations (requires the target widget's current position).
        /// </summary>
        private static bool TryResolveDirectionalMove(
            string intent, Widget widget, out (float PosX, float PosY) result)
        {
            result = default;
            switch (intent)
            {
                case "right":
                    result = (MathF.Round(Math.Max(0, GridColumns - widget.Width)), MathF.Round(widget.PosY));
                    return true;
                case "left":
                    result = (0, MathF.Round(widget.PosY));
                    return true;
                case "up" or "top":
                    result = (MathF.Round(widget.PosX), 0);
                    return true;
                case "down" or "bottom":
                    result = (MathF.Round(widget.PosX), MathF.Round(widget.PosY + 10));
                    return true;
                default:
                    return false;
            }
        }

        private static bool TryResolveNamedPosition(
            string intent,
            List<Widget> widgets,
            float width,
            float height,
            out (float PosX, float PosY, float Width, float Height) result)
        {
            result = default;

            switch (intent)
            {
                case "top_left":
                    result = (0, 0, width, height);
                    return true;

                case "top_right":
                    result = (Math.Max(0, GridColumns - width), 0, width, height);
                    return true;

                case "top_center":
                    result = (Math.Max(0, (GridColumns - width) / 2), 0, width, height);
                    return true;

                case "bottom_left":
                    result = (0, GetNextYPosition(widgets), width, height);
                    return true;

                case "bottom_right":
                    result = (Math.Max(0, GridColumns - width), GetNextYPosition(widgets), width, height);
                    return true;

                case "bottom_center":
                    result = (Math.Max(0, (GridColumns - width) / 2), GetNextYPosition(widgets), width, height);
                    return true;

                case "center":
                    var midY = widgets.Count == 0 ? 0 : GetNextYPosition(widgets) / 2f;
                    result = (Math.Max(0, (GridColumns - width) / 2), midY, width, height);
                    return true;

                default:
                    return false;
            }
        }

        private static bool TryResolveRelativePosition(
            string intent,
            List<Widget> widgets,
            float width,
            float height,
            IWidgetCatalog? catalog,
            out (float PosX, float PosY, float Width, float Height) result)
        {
            result = default;

            // Parse "below_<reference>", "next_to_<reference>", "right_of_<reference>", "left_of_<reference>"
            string? prefix = null;
            string? reference = null;

            foreach (var p in new[] { "below_", "above_", "next_to_", "right_of_", "left_of_" })
            {
                if (intent.StartsWith(p))
                {
                    prefix = p.TrimEnd('_');
                    reference = intent[p.Length..];
                    break;
                }
            }

            if (prefix == null || string.IsNullOrWhiteSpace(reference))
                return false;

            // Find the referenced widget by type, label, or alias
            var refWidget = FindWidgetByReference(reference, widgets, catalog);
            if (refWidget == null)
                return false;

            switch (prefix)
            {
                case "below":
                    {
                        var candidateY = refWidget.PosY + refWidget.Height;
                        // If any existing widget already occupies this exact row at the same x, fall back to bottom
                        if (IsRowOccupied(candidateY, refWidget.PosX, widgets))
                            candidateY = GetNextYPosition(widgets);
                        result = (refWidget.PosX, candidateY, width, height);
                        return true;
                    }

                case "above":
                    result = (refWidget.PosX, Math.Max(0, refWidget.PosY - height), width, height);
                    return true;

                case "next_to":
                case "right_of":
                    var rightX = refWidget.PosX + refWidget.Width;
                    if (rightX + width > GridColumns)
                        rightX = Math.Max(0, GridColumns - width);
                    result = (rightX, refWidget.PosY, width, height);
                    return true;

                case "left_of":
                    result = (Math.Max(0, refWidget.PosX - width), refWidget.PosY, width, height);
                    return true;

                default:
                    return false;
            }
        }

        /// <summary>
        /// Returns true if any widget already has its top-left at (posX, posY), indicating
        /// a new widget placed there would directly overlap an existing one.
        /// </summary>
        private static bool IsRowOccupied(float posY, float posX, List<Widget> widgets)
        {
            return widgets.Any(w => Math.Abs(w.PosY - posY) < 0.5f && Math.Abs(w.PosX - posX) < 0.5f);
        }

        private static Widget? FindWidgetByReference(string reference, List<Widget> widgets, IWidgetCatalog? catalog)
        {
            var norm = reference.Trim().ToLowerInvariant().Replace(' ', '-');

            // Direct type match
            var byType = widgets.FirstOrDefault(w =>
                (w.Type ?? "").Equals(norm, StringComparison.OrdinalIgnoreCase));
            if (byType != null) return byType;

            // Check if catalog can resolve the reference to a type
            if (catalog != null)
            {
                var resolved = catalog.ResolveByNameOrAlias(reference);
                if (resolved != null)
                {
                    var byResolved = widgets.FirstOrDefault(w =>
                        (w.Type ?? "").Equals(resolved.Type, StringComparison.OrdinalIgnoreCase));
                    if (byResolved != null) return byResolved;
                }
            }

            // Partial match on type
            return widgets.FirstOrDefault(w =>
                (w.Type ?? "").Contains(norm, StringComparison.OrdinalIgnoreCase));
        }

        private static float GetNextYPosition(List<Widget> widgets)
        {
            if (widgets.Count == 0) return 0;
            return widgets.Max(w => w.PosY + w.Height);
        }

        /// <summary>
        /// Rounds all coordinates to the nearest integer so they align to GridStack's column grid.
        /// </summary>
        private static (float PosX, float PosY, float Width, float Height) Snap(
            float posX, float posY, float width, float height)
        {
            return (MathF.Round(posX), MathF.Round(posY), MathF.Round(width), MathF.Round(height));
        }
    }
}
