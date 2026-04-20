using Api.Services.AI.Abstractions;
using Api.Services.AI.Models;

namespace Api.Services.AI.Implementations
{
    /// <summary>
    /// Canonical widget catalog aligned with the frontend's LayoutRendererService.componentMap
    /// and DashboardComponent.widgetMetadata.
    ///
    /// Every entry here MUST correspond to a widget type the Angular frontend can actually render.
    /// Do NOT add types that don't exist in LayoutRendererService.componentMap.
    ///
    /// Source of truth for:
    ///   - AI prompt context (tells the LLM what widget types exist)
    ///   - Action validation (rejects unknown widget types)
    ///   - Default value resolution (fills in optional inputs)
    ///   - Widget resolution by alias (maps natural language names to type strings)
    /// </summary>
    public class WidgetCatalog : IWidgetCatalog
    {
        private readonly List<WidgetCatalogEntry> _entries = new()
        {
            new(
                Type: "produced-units",
                Label: "Produced Units",
                DefaultWidth: 4,
                DefaultHeight: 5,
                RequiredInputs: new()
                {
                    new("metricKey", "string", "Metric key identifier", "produced-units"),
                    new("nodeId", "number", "Machine node ID from Connectitude", 18555)
                },
                OptionalInputs: new()
                {
                    new("day", "string", "Reference day (e.g. 'yesterday', 'today')", "yesterday"),
                    new("target", "number", "Target unit count", 90000)
                },
                Description: "Shows total units produced in a shift. Requires a machine nodeId.",
                Aliases: new() { "produced units", "production", "units produced", "output" }
            ),

            new(
                Type: "green-cross",
                Label: "Green Cross",
                DefaultWidth: 4,
                DefaultHeight: 14,
                RequiredInputs: new(),
                OptionalInputs: new()
                {
                    new("commentToggle", "boolean", "Show comment field", true)
                },
                Description: "Safety incidents and near-misses tracker (Green Cross calendar).",
                Aliases: new() { "green cross", "safety", "safety cross", "incidents" }
            ),

            new(
                Type: "calendar-quality",
                Label: "Quality Calendar",
                DefaultWidth: 4,
                DefaultHeight: 12,
                RequiredInputs: new()
                {
                    new("type", "string", "Must be 'Quality'", "Quality")
                },
                OptionalInputs: new()
                {
                    new("commentToggle", "boolean", "Show comment field", true),
                    new("useApi", "boolean", "Enable API-backed data loading", true),
                    new("nodeId", "number", "Machine node ID from Connectitude", 18555),
                    new("thresholdBad", "number", "Threshold for red/bad state", 80),
                    new("thresholdGood", "number", "Threshold for green/good state", 100),
                    new("colorGood", "string", "Color for good/green state", "#82C341"),
                    new("colorOk", "string", "Color for ok/yellow state", "#FFEE00"),
                    new("colorBad", "string", "Color for bad/red state", "#EF5350")
                },
                Description: "Monthly calendar view of quality performance metrics.",
                Aliases: new() { "quality", "quality calendar", "quality widget" }
            ),

            new(
                Type: "calendar-cost",
                Label: "Cost Calendar",
                DefaultWidth: 4,
                DefaultHeight: 12,
                RequiredInputs: new()
                {
                    new("type", "string", "Must be 'Cost'", "Cost")
                },
                OptionalInputs: new()
                {
                    new("commentToggle", "boolean", "Show comment field", true),
                    new("useApi", "boolean", "Enable API-backed data loading", true),
                    new("thresholdBad", "number", "Threshold for red/bad state", 80),
                    new("thresholdGood", "number", "Threshold for green/good state", 100),
                    new("colorGood", "string", "Color for good/green state", "#82C341"),
                    new("colorOk", "string", "Color for ok/yellow state", "#FFEE00"),
                    new("colorBad", "string", "Color for bad/red state", "#EF5350")
                },
                Description: "Monthly calendar view of cost performance against budget.",
                Aliases: new() { "cost", "cost calendar", "cost widget", "budget" }
            ),

            new(
                Type: "calendar-delivery",
                Label: "Delivery Calendar",
                DefaultWidth: 4,
                DefaultHeight: 12,
                RequiredInputs: new()
                {
                    new("type", "string", "Must be 'Delivery'", "Delivery")
                },
                OptionalInputs: new()
                {
                    new("commentToggle", "boolean", "Show comment field", true),
                    new("useApi", "boolean", "Enable API-backed data loading", true),
                    new("nodeId", "number", "Machine node ID from Connectitude", 18555),
                    new("thresholdBad", "number", "Threshold for red/bad state", 80),
                    new("thresholdGood", "number", "Threshold for green/good state", 100),
                    new("colorGood", "string", "Color for good/green state", "#82C341"),
                    new("colorOk", "string", "Color for ok/yellow state", "#FFEE00"),
                    new("colorBad", "string", "Color for bad/red state", "#EF5350")
                },
                Description: "Monthly calendar view of delivery performance and fulfillment.",
                Aliases: new() { "delivery", "delivery calendar", "delivery widget", "shipment" }
            ),

            new(
                Type: "calendar-people",
                Label: "People Calendar",
                DefaultWidth: 4,
                DefaultHeight: 12,
                RequiredInputs: new()
                {
                    new("type", "string", "Must be 'People'", "People")
                },
                OptionalInputs: new()
                {
                    new("commentToggle", "boolean", "Show comment field", true),
                    new("useApi", "boolean", "Enable API-backed data loading", true),
                    new("nodeId", "number", "Machine node ID from Connectitude", 18555),
                    new("thresholdBad", "number", "Threshold for red/bad state", 80),
                    new("thresholdGood", "number", "Threshold for green/good state", 100),
                    new("colorGood", "string", "Color for good/green state", "#82C341"),
                    new("colorOk", "string", "Color for ok/yellow state", "#FFEE00"),
                    new("colorBad", "string", "Color for bad/red state", "#EF5350")
                },
                Description: "Monthly calendar view of people/attendance KPIs.",
                Aliases: new() { "people", "people calendar", "people widget", "staffing" }
            ),

            new(
                Type: "sqcdp",
                Label: "SQCDP Overview",
                DefaultWidth: 20,
                DefaultHeight: 14,
                RequiredInputs: new(),
                OptionalInputs: new()
                {
                    new("nodeId", "number", "Machine node ID from Connectitude", 18555),
                    new("thresholdBad", "number", "Threshold for red/bad state", 80),
                    new("thresholdGood", "number", "Threshold for green/good state", 100),
                    new("colorOverrideEnabled", "boolean", "Enable custom SQCDP color overrides", false),
                    new("colorGood", "string", "Color for good/green state", "#82C341"),
                    new("colorOk", "string", "Color for ok/yellow state", "#FFEE00"),
                    new("colorBad", "string", "Color for bad/red state", "#EF5350"),
                    new("commentToggle", "boolean", "Show comment field", true)
                },
                Description: "Unified view of all five SQCDP pillars (Safety, Quality, Cost, Delivery, People).",
                Aliases: new() { "sqcdp", "sqcdp overview", "overview", "all pillars" }
            ),

            new(
                Type: "three-week-attendance",
                Label: "Three Week Attendance",
                DefaultWidth: 11,
                DefaultHeight: 7,
                RequiredInputs: new(),
                OptionalInputs: new()
                {
                    new("showTasks", "boolean", "Show tasks column", true),
                    new("showRoles", "boolean", "Show roles column", true),
                    new("attendanceUpdates", "array", "Attendance change requests. Example: [{\"person\":\"A. Larsson\",\"day\":4,\"status\":\"holiday\"}]", new List<object>())
                },
                Description: "Rolling three-week view of employee attendance.",
                Aliases: new() { "attendance", "three week attendance", "3 week attendance", "weekly attendance" }
            ),

            new(
                Type: "todo",
                Label: "Todo",
                DefaultWidth: 10,
                DefaultHeight: 4,
                RequiredInputs: new(),
                OptionalInputs: new()
                {
                    new("boardData", "object", "Structured TODO board data with columns and tasks.", new Dictionary<string, object?>
                    {
                        ["id"] = "1",
                        ["name"] = "My Todo Board",
                        ["columns"] = new List<object>
                        {
                            new Dictionary<string, object?> { ["id"] = "col-1", ["name"] = "To Do", ["order"] = 0, ["tasks"] = new List<object>() },
                            new Dictionary<string, object?> { ["id"] = "col-2", ["name"] = "Doing", ["order"] = 1, ["tasks"] = new List<object>() },
                            new Dictionary<string, object?> { ["id"] = "col-3", ["name"] = "Done", ["order"] = 2, ["tasks"] = new List<object>() },
                        }
                    }),
                    new("availableUsersInput", "array", "Assignable users shown in the TODO widget.", new List<object>
                    {
                        new Dictionary<string, object?> { ["id"] = "1", ["name"] = "Felix Cenusa" },
                        new Dictionary<string, object?> { ["id"] = "2", ["name"] = "Daniel Mohagheghifard" },
                        new Dictionary<string, object?> { ["id"] = "3", ["name"] = "Elias Bakhshi" },
                        new Dictionary<string, object?> { ["id"] = "4", ["name"] = "Adam Larsson" },
                        new Dictionary<string, object?> { ["id"] = "5", ["name"] = "Alexander Sundvisson" },
                        new Dictionary<string, object?> { ["id"] = "6", ["name"] = "Silas Hofer" },
                        new Dictionary<string, object?> { ["id"] = "7", ["name"] = "Marcus Ahlin" },
                        new Dictionary<string, object?> { ["id"] = "8", ["name"] = "William Stenqvist" },
                        new Dictionary<string, object?> { ["id"] = "9", ["name"] = "Nasrollah Moahammadi" },
                        new Dictionary<string, object?> { ["id"] = "10", ["name"] = "Daniel Svensson" },
                    }),
                },
                Description: "Task management widget for action items and follow-ups.",
                Aliases: new() { "todo", "to-do", "tasks", "task list", "action items" }
            ),

            new(
                Type: "five-s",
                Label: "5S",
                DefaultWidth: 10,
                DefaultHeight: 7,
                RequiredInputs: new(),
                OptionalInputs: new()
                {
                    new("boardData", "object", "Structured 5S board data with audit items and task definitions.", new Dictionary<string, object?>
                    {
                        ["id"] = "",
                        ["name"] = "5S Audit Board",
                        ["auditItems"] = new List<object>()
                    }),
                },
                Description: "5S audit scores (Sort, Set in Order, Shine, Standardize, Sustain).",
                Aliases: new() { "5s", "five s", "5s audit", "workplace organization" }
            ),

            new(
                Type: "five-s-custom-tasks",
                Label: "5S with Custom Tasks",
                DefaultWidth: 10,
                DefaultHeight: 7,
                RequiredInputs: new(),
                OptionalInputs: new()
                {
                    new("boardData", "object", "Structured 5S custom-task board data with audit items and task definitions.", new Dictionary<string, object?>
                    {
                        ["id"] = "",
                        ["name"] = "5S Audit Board",
                        ["auditItems"] = new List<object>()
                    }),
                },
                Description: "5S audit with custom task management.",
                Aliases: new() { "5s custom", "five s custom", "5s with tasks", "5s custom tasks" }
            ),

            new(
                Type: "label-text-input",
                Label: "Label + Text Input",
                DefaultWidth: 6,
                DefaultHeight: 3,
                RequiredInputs: new(),
                OptionalInputs: new()
                {
                    new("label", "string", "Label text shown above the input", "Label"),
                    new("value", "string", "Current input value", string.Empty),
                    new("fontSize", "number", "Input font size in pixels", 14)
                },
                Description: "A simple editable label with a text input field.",
                Aliases: new() { "label", "text input", "label input", "note input" }
            ),
        };

        // Pre-built lookup for fast type resolution
        private readonly Dictionary<string, WidgetCatalogEntry> _byType;

        public WidgetCatalog()
        {
            _byType = _entries.ToDictionary(e => e.Type, StringComparer.OrdinalIgnoreCase);
        }

        public IReadOnlyList<WidgetCatalogEntry> GetAll() => _entries.AsReadOnly();

        public WidgetCatalogEntry? Get(string type)
        {
            _byType.TryGetValue(type, out var entry);
            return entry;
        }

        public bool Exists(string type) => _byType.ContainsKey(type);

        public WidgetCatalogEntry? ResolveByNameOrAlias(string nameOrAlias)
        {
            if (string.IsNullOrWhiteSpace(nameOrAlias))
                return null;

            var normalized = nameOrAlias.Trim().ToLowerInvariant();

            // 1. Exact type match
            if (_byType.TryGetValue(normalized, out var exact))
                return exact;

            // 2. Exact label match (case-insensitive)
            var byLabel = _entries.FirstOrDefault(e =>
                e.Label.Equals(normalized, StringComparison.OrdinalIgnoreCase));
            if (byLabel != null)
                return byLabel;

            // 3. Exact alias match
            var byAlias = _entries.FirstOrDefault(e =>
                e.Aliases.Any(a => a.Equals(normalized, StringComparison.OrdinalIgnoreCase)));
            if (byAlias != null)
                return byAlias;

            // 4. Substring match on aliases (e.g., "quality" matches "quality calendar")
            var substringMatches = _entries
                .Where(e =>
                    e.Aliases.Any(a => a.Contains(normalized, StringComparison.OrdinalIgnoreCase)) ||
                    e.Label.Contains(normalized, StringComparison.OrdinalIgnoreCase) ||
                    e.Type.Contains(normalized, StringComparison.OrdinalIgnoreCase))
                .ToList();

            // Only return if unambiguous
            if (substringMatches.Count == 1)
                return substringMatches[0];

            return null;
        }
    }
}
