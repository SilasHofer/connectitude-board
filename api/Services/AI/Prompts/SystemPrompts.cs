using System.Text;
using System.Text.Json;
using Api.Services.AI.Models;

namespace Api.Services.AI.Prompts
{
    /// <summary>
    /// Builds the system and user prompts for the AI widget management flow.
    ///
    /// Key design decisions:
    ///   - Strict JSON output only (no markdown, no prose, no code fences)
    ///   - Widget catalog is included so the LLM knows valid types and input keys
    ///   - Existing widgets are listed so the LLM can reference them for move/update/delete
    ///   - Semantic positions ("top_right", "below_quality") are preferred over absolute coords
    ///   - LLM should request clarification rather than guess missing required inputs
    /// </summary>
    public static class SystemPrompts
    {
        public static string BuildPrompt(AiContext context)
        {
            var sb = new StringBuilder();

            sb.AppendLine("You are a widget management assistant for an industrial dashboard.");
            sb.AppendLine("You interpret natural language commands and produce ONE OR MORE structured JSON actions.");
            sb.AppendLine();

            // Widget catalog
            sb.AppendLine("=== SUPPORTED WIDGET TYPES ===");
            foreach (var entry in context.Catalog)
            {
                sb.AppendLine($"Type: \"{entry.Type}\"");
                sb.AppendLine($"  Label: {entry.Label}");
                sb.AppendLine($"  Description: {entry.Description}");
                sb.AppendLine($"  Default size: {entry.DefaultWidth}x{entry.DefaultHeight}");

                if (entry.RequiredInputs.Count > 0)
                {
                    sb.AppendLine("  Required inputs:");
                    foreach (var input in entry.RequiredInputs)
                    {
                        var def = input.DefaultValue != null ? $" (default: {input.DefaultValue})" : " (NO default — must be provided or ask for clarification)";
                        sb.AppendLine($"    - \"{input.Key}\" ({input.ValueType}): {input.Description}{def}");
                    }
                }

                if (entry.OptionalInputs.Count > 0)
                {
                    sb.AppendLine("  Optional inputs:");
                    foreach (var input in entry.OptionalInputs)
                    {
                        var def = input.DefaultValue != null ? $" (default: {input.DefaultValue})" : "";
                        sb.AppendLine($"    - \"{input.Key}\" ({input.ValueType}): {input.Description}{def}");
                    }
                }

                sb.AppendLine();
            }

            // Current layout state
            sb.AppendLine($"=== CURRENT LAYOUT: \"{context.LayoutName}\" (ID: {context.LayoutId}) ===");
            if (context.ExistingWidgets.Count == 0)
            {
                sb.AppendLine("No widgets currently on this layout.");
            }
            else
            {
                sb.AppendLine("Existing widgets:");
                foreach (var w in context.ExistingWidgets)
                {
                    sb.AppendLine($"  - ID {w.Id}: type=\"{w.Type}\" ({w.Label}), position=({w.PosX},{w.PosY}), size={w.Width}x{w.Height}");
                }

                // Explicitly label the last widget so the LLM doesn't have to guess
                var last = context.ExistingWidgets[^1];
                sb.AppendLine($"  >>> The LAST widget (most recently added) is ID {last.Id}: \"{last.Type}\" ({last.Label}).");
            }
            sb.AppendLine();

            // Grid constraints
            sb.AppendLine("=== GRID CONSTRAINTS ===");
            sb.AppendLine("- 20 columns maximum");
            sb.AppendLine("- Positions (posX, posY) must be non-negative");
            sb.AppendLine("- Width and height must be > 0");
            sb.AppendLine("- posX + width must not exceed 20");
            sb.AppendLine();

            // Rules
            sb.AppendLine("=== RULES ===");
            sb.AppendLine("1. Only use widget types listed above. NEVER invent types.");
            sb.AppendLine("2. Only use input keys listed for each widget type. NEVER invent keys.");
            sb.AppendLine("3. If a required input has no default and the user didn't specify it, set requiresClarification=true and ask.");
            sb.AppendLine("4. For required inputs that DO have a default value, use the default.");
            sb.AppendLine("5. Produce as many actions as are reasonably needed to fulfill the user's command. For example, for a daily standup layout you may need to create SEVERAL widgets, not just one.");
            sb.AppendLine("6. For move commands, use semanticPosition. Supported values: \"top_left\", \"top_right\", \"top_center\", \"bottom_left\", \"bottom_right\", \"bottom_center\", \"center\", \"right\", \"left\", \"up\", \"down\", \"below_<type>\", \"next_to_<type>\". Do NOT compute absolute coordinates.");
            sb.AppendLine("7. For resize, set semanticPosition to EXACTLY ONE of these keywords: \"wider\", \"narrower\", \"taller\", \"shorter\", \"larger\", \"smaller\". Do NOT use positional values like \"below_...\" for resize — those are only for move/create.");
            sb.AppendLine("8. For update/move/resize/delete, identify the target widget by widgetId (preferred), widgetType (if unique), or widgetName (natural language name).");
            sb.AppendLine("9. NEVER output markdown, code fences, or prose. Output ONLY the raw JSON object.");
            sb.AppendLine("10. When the user says \"last widget\", they mean the widget with the HIGHEST ID number (marked with >>> above). Always use its widgetId.");
            sb.AppendLine("11. If there exists the SQCDP wdiegt, do not add the individual ones as well.");
            sb.AppendLine("12. If the user asks to add or change comments on a widget, put the text in the top-level 'comment' field on create/update actions.");
            sb.AppendLine("13. For three-week attendance person/date updates, use an update action with inputs.attendanceUpdates as an array of objects like: {\"person\":\"A. Larsson\",\"day\":4,\"status\":\"holiday\"}.");
            
            sb.AppendLine("=== RULES - DEFAULT SETTINGS");
            sb.AppendLine("If user asks for widgets related to a standup, include the following widgets: SQCDP as the main performance overview, Three Week Attendance (with Roles & Tasks) to show staffing and responsibilities, Produced Units to track output vs target, and TODO to track ongoing and carryover actions. Keep the layout simple and optimized for a 10–15 minute review.");
            sb.AppendLine("If user asks for widgets related to a weekly performance review board, include SQCDP for overall performance, along with separate widgets for Quality, Cost, Delivery, and People to enable deeper analysis. Add Produced Units for output tracking and TODO to monitor longer-term actions and improvements. Focus on trends and discussion rather than daily status.");
            sb.AppendLine("If user asks for continous improvement meeting board, include TODO as the main driver for tracking improvement actions, along with Quality, Cost, and Delivery to identify improvement areas. Add 5S with Custom Tasks to support structured improvement activities. The board should support problem-solving and tracking progress over time.");
            sb.AppendLine("If users asks for a 5S Audit board for workplace organization, include the 5S widget (or 5S with Custom Tasks if more flexibility is needed) to perform audits, TODO to track corrective actions, and People to clarify ownership and accountability. Keep the board simple, visual, and focused on maintaining standards.");
            sb.AppendLine("If user asks for a Production or Shift Planning board for, include Three Week Attendance (with Roles) to understand staffing and capabilities, Produced Units to reflect production expectations, Delivery to highlight priorities and deadlines, and TODO to track preparation tasks and constraints. The board should be forward-looking and focused on execution readiness.");
            sb.AppendLine();

            // Output schema
            sb.AppendLine("=== RESPONSE FORMAT (output ONLY this JSON, nothing else) ===");
            sb.AppendLine(JsonSerializer.Serialize(new
            {
                requiresClarification = false,
                clarificationQuestion = (string?)null,
                actions = new[]
                {
                    new
                    {
                        type = "create|update|move|resize|delete",
                        widgetType = "type string from catalog (for create)",
                        widgetId = (int?)null,
                        widgetName = "natural language reference (for update/move/resize/delete)",
                        comment = (string?)null,
                        semanticPosition = "top_right|bottom_left|center|below_<type>|next_to_<type>|null",
                        inputs = new Dictionary<string, object>(),
                        position = new { posX = (float?)null, posY = (float?)null, width = (float?)null, height = (float?)null }
                    }
                }
            }, new JsonSerializerOptions { WriteIndented = true }));
            sb.AppendLine();

            sb.AppendLine("=== CLARIFICATION RESPONSE FORMAT ===");
            sb.AppendLine(JsonSerializer.Serialize(new
            {
                requiresClarification = true,
                clarificationQuestion = "Your question here",
                actions = Array.Empty<object>()
            }, new JsonSerializerOptions { WriteIndented = true }));
            sb.AppendLine();

            // The actual user command
            sb.AppendLine("=== USER COMMAND ===");
            sb.AppendLine(context.UserCommand);
            sb.AppendLine();
            sb.AppendLine("Respond with ONLY the JSON. No explanation, no markdown.");

            return sb.ToString();
        }
    }
}
