using System.Text.Json;
using Api.Data;
using Api.Models;
using Api.Services.AI.Abstractions;
using Api.Services.AI.Models;
using Api.Services.AI.Prompts;
using Microsoft.EntityFrameworkCore;
using Microsoft.SemanticKernel;
using Microsoft.SemanticKernel.ChatCompletion;
using static api.Controllers.LayoutController;

namespace Api.Services.AI.Implementations
{
    /// <summary>
    /// Core orchestrator for AI-assisted widget management.
    ///
    /// Flow:
    ///   1. Load layout + existing widgets from DB
    ///   2. Build compact AI context (catalog + layout state + command)
    ///   3. Invoke Semantic Kernel → get raw JSON
    ///   4. Parse into AiModelResponse (wrapper with requiresClarification + actions)
    ///   5. If clarification needed → return immediately
    ///   6. Take primary action (MVP: one action per command)
    ///   7. Validate via IAiValidator
    ///   8. Apply via existing persistence patterns (WidgetPersistenceHelpers)
    ///   9. Reload layout → return AiCommandResponse with updatedLayout
    /// </summary>
    public class AiWidgetOrchestrator : IAiWidgetOrchestrator
    {
        private readonly CBoardsContext _context;
        private readonly IAiKernelFactory _kernelFactory;
        private readonly IWidgetCatalog _catalog;
        private readonly IAiValidator _validator;
        private readonly ILogger<AiWidgetOrchestrator> _logger;

        public AiWidgetOrchestrator(
            CBoardsContext context,
            IAiKernelFactory kernelFactory,
            IWidgetCatalog catalog,
            IAiValidator validator,
            ILogger<AiWidgetOrchestrator> logger)
        {
            _context = context;
            _kernelFactory = kernelFactory;
            _catalog = catalog;
            _validator = validator;
            _logger = logger;
        }

        public async Task<AiCommandResponse> InterpretAndApplyAsync(
            AiCommand request,
            CancellationToken ct = default)
        {
            // 1. Validate request
            if (string.IsNullOrWhiteSpace(request.LayoutName))
                return Error("Layout name is required.");
            if (string.IsNullOrWhiteSpace(request.Command))
                return Error("Command is required.");

            try
            {
                // 2. Load layout
                var layout = await _context.Layouts
                    .Include(l => l.Widgets)
                    .Include(l => l.Boards)
                    .FirstOrDefaultAsync(l => l.Name == request.LayoutName, ct);

                if (layout == null)
                    return Error($"Layout '{request.LayoutName}' not found.");

                // 3. Build AI context
                var aiContext = BuildContext(layout, request.Command);

                // 4. Invoke Semantic Kernel
                var rawResponse = await InvokeKernelAsync(aiContext, ct);
                if (rawResponse == null)
                    return Error("AI model returned an empty response. Please try rephrasing your command.");

                // 5. Parse model response into AiModelResponse wrapper
                var modelResponse = ParseModelResponse(rawResponse);
                if (modelResponse == null)
                    return Error("Could not parse AI response. The model may have returned invalid JSON. Please try again.");

                // 6. If LLM requested clarification, return it directly
                if (modelResponse.RequiresClarification)
                {
                    return new AiCommandResponse(
                        Message: modelResponse.ClarificationQuestion ?? "More information is needed.",
                        Success: false,
                        RequiresClarification: true,
                        ClarificationQuestion: modelResponse.ClarificationQuestion,
                        Actions: new(),
                        UpdatedLayout: null);
                }

                // 7. Extract actions
                var actions = modelResponse.GetActions();
                if (actions.Count == 0)
                    return Error("AI did not produce any actions. Please try rephrasing your command.");

                var appliedActions = new List<AiParsedAction>();
                var messages = new List<string>();

                // 8. Validate and apply each action in sequence
                foreach (var action in actions)
                {
                    var validation = _validator.Validate(action, layout, _catalog);
                    if (!validation.IsValid)
                    {
                        if (validation.RequiresClarification)
                        {
                            return new AiCommandResponse(
                                Message: validation.ClarificationQuestion ?? "More information is needed.",
                                Success: false,
                                RequiresClarification: true,
                                ClarificationQuestion: validation.ClarificationQuestion,
                                Actions: new(),
                                UpdatedLayout: null);
                        }

                        return Error(string.Join(" ", validation.Errors));
                    }

                    var applyResult = await ApplyActionAsync(
                        layout, action, validation.ResolvedWidget, ct);

                    if (!applyResult.Success)
                        return Error(applyResult.Message);

                    appliedActions.Add(action);
                    messages.Add(applyResult.Message);
                }

                // 9. Persist all changes
                await _context.SaveChangesAsync(ct);

                // 10. Reload layout → build LayoutDto
                var updatedLayout = await ReloadLayoutDtoAsync(layout.Id, ct);

                var finalMessage = messages.Count == 1
                    ? messages[0]
                    : string.Join(" ", messages);

                return new AiCommandResponse(
                    Message: finalMessage,
                    Success: true,
                    RequiresClarification: false,
                    ClarificationQuestion: null,
                    Actions: appliedActions,
                    UpdatedLayout: updatedLayout);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in AI widget orchestrator for command: {Command}", request.Command);
                return Error("An internal error occurred. Please try again.");
            }
        }

        // ─── Context Building ─────────────────────────────────────────

        private AiContext BuildContext(Layout layout, string command)
        {
            var existingWidgets = (layout.Widgets ?? new List<Widget>())
                .OrderBy(w => w.Id)
                .Select(w =>
                {
                    var entry = _catalog.Get(w.Type ?? "");
                    return new ExistingWidgetInfo(
                        Id: w.Id,
                        Type: w.Type,
                        Label: entry?.Label ?? w.Type,
                        PosX: w.PosX,
                        PosY: w.PosY,
                        Width: w.Width,
                        Height: w.Height);
                })
                .ToList();

            return new AiContext
            {
                LayoutName = layout.Name,
                LayoutId = layout.Id,
                ExistingWidgets = existingWidgets,
                Catalog = _catalog.GetAll(),
                UserCommand = command
            };
        }

        // ─── Kernel Invocation ────────────────────────────────────────

        private async Task<string?> InvokeKernelAsync(AiContext context, CancellationToken ct)
        {
            var kernel = _kernelFactory.CreateKernel();
            var chatService = kernel.GetRequiredService<IChatCompletionService>();

            var prompt = SystemPrompts.BuildPrompt(context);

            _logger.LogInformation("AI prompt length: {Length} chars", prompt.Length);

            var chatHistory = new ChatHistory();
            chatHistory.AddUserMessage(prompt);

            var response = await chatService.GetChatMessageContentAsync(
                chatHistory, cancellationToken: ct);

            var content = response?.Content;

            _logger.LogInformation("AI raw response: {Response}", content);

            return content;
        }

        // ─── Response Parsing ─────────────────────────────────────────

        private AiModelResponse? ParseModelResponse(string raw)
        {
            // Strip common LLM artifacts: markdown code fences, leading/trailing whitespace
            var cleaned = raw.Trim();
            if (cleaned.StartsWith("```"))
            {
                var firstNewline = cleaned.IndexOf('\n');
                if (firstNewline > 0)
                    cleaned = cleaned[(firstNewline + 1)..];
                if (cleaned.EndsWith("```"))
                    cleaned = cleaned[..^3];
                cleaned = cleaned.Trim();
            }

            try
            {
                using var doc = JsonDocument.Parse(cleaned);
                var root = doc.RootElement;

                // Check if this is the full wrapper format (has "actions" array or "requiresClarification")
                if (root.TryGetProperty("actions", out _) || root.TryGetProperty("requiresClarification", out _))
                {
                    var clarify = root.TryGetProperty("requiresClarification", out var cEl) && cEl.GetBoolean();
                    var question = root.TryGetProperty("clarificationQuestion", out var qEl)
                        ? qEl.GetString() : null;

                    var actions = new List<AiParsedAction>();
                    if (root.TryGetProperty("actions", out var actionsEl) && actionsEl.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var actionEl in actionsEl.EnumerateArray())
                            actions.Add(ParseActionFromElement(actionEl));
                    }

                    return new AiModelResponse(clarify, question, actions);
                }

                // Otherwise, smaller LLMs return a raw action object directly
                if (root.TryGetProperty("type", out var typeEl) && typeEl.ValueKind == JsonValueKind.String)
                {
                    var action = ParseActionFromElement(root);
                    if (action.IsValidType())
                    {
                        _logger.LogInformation("LLM returned raw action — auto-wrapping.");
                        return new AiModelResponse(false, null, new List<AiParsedAction> { action });
                    }
                }

                _logger.LogError("Unrecognized AI response structure: {Response}", cleaned);
                return null;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to parse AI response: {Response}", cleaned);
                return null;
            }
        }

        /// <summary>
        /// Manually parses a JSON element into AiParsedAction, handling common LLM quirks:
        ///   - "position" can be a string (semantic) or an object (coordinates)
        ///   - "semanticPosition" may or may not be present
        ///   - Fields may be missing entirely
        /// </summary>
        private static AiParsedAction ParseActionFromElement(JsonElement el)
        {
            var type = el.TryGetProperty("type", out var t) ? t.GetString() ?? "" : "";
            var widgetType = el.TryGetProperty("widgetType", out var wt) ? wt.GetString() : null;
            var widgetId = el.TryGetProperty("widgetId", out var wi) && wi.ValueKind == JsonValueKind.Number
                ? wi.GetInt32() : (int?)null;
            var widgetName = el.TryGetProperty("widgetName", out var wn) ? wn.GetString() : null;
            var comment = el.TryGetProperty("comment", out var c) ? c.GetString() : null;

            // Parse semantic position — LLMs may put it in "position" (as string) or "semanticPosition"
            string? semanticPosition = null;
            PositionData? positionData = null;

            if (el.TryGetProperty("semanticPosition", out var sp) && sp.ValueKind == JsonValueKind.String)
                semanticPosition = sp.GetString();

            if (el.TryGetProperty("position", out var pos))
            {
                if (pos.ValueKind == JsonValueKind.String)
                {
                    // LLM put semantic position in "position" field as a string
                    semanticPosition ??= pos.GetString();
                }
                else if (pos.ValueKind == JsonValueKind.Object)
                {
                    var px = pos.TryGetProperty("posX", out var pxEl) && pxEl.ValueKind == JsonValueKind.Number
                        ? pxEl.GetSingle() : (float?)null;
                    var py = pos.TryGetProperty("posY", out var pyEl) && pyEl.ValueKind == JsonValueKind.Number
                        ? pyEl.GetSingle() : (float?)null;
                    var pw = pos.TryGetProperty("width", out var pwEl) && pwEl.ValueKind == JsonValueKind.Number
                        ? pwEl.GetSingle() : (float?)null;
                    var ph = pos.TryGetProperty("height", out var phEl) && phEl.ValueKind == JsonValueKind.Number
                        ? phEl.GetSingle() : (float?)null;

                    if (px.HasValue || py.HasValue || pw.HasValue || ph.HasValue)
                        positionData = new PositionData(px, py, pw, ph);
                }
            }

            // Parse inputs
            Dictionary<string, object>? inputs = null;
            if (el.TryGetProperty("inputs", out var inp) && inp.ValueKind == JsonValueKind.Object)
            {
                inputs = new Dictionary<string, object>();
                foreach (var prop in inp.EnumerateObject())
                {
                    // Skip null values — don't persist them (prevents "null" string artefacts)
                    if (prop.Value.ValueKind == JsonValueKind.Null)
                        continue;

                    inputs[prop.Name] = ConvertJsonValue(prop.Value);
                }
            }

            return new AiParsedAction(
                Type: type,
                WidgetType: widgetType,
                WidgetId: widgetId,
                WidgetName: widgetName,
                Comment: comment,
                Inputs: inputs,
                SemanticPosition: semanticPosition,
                Position: positionData);
        }

        private static object ConvertJsonValue(JsonElement value)
        {
            return value.ValueKind switch
            {
                JsonValueKind.String => value.GetString() ?? string.Empty,
                JsonValueKind.Number => value.TryGetInt64(out var i) ? i : value.GetDouble(),
                JsonValueKind.True => true,
                JsonValueKind.False => false,
                JsonValueKind.Array => value.EnumerateArray().Select(ConvertJsonValue).ToList(),
                JsonValueKind.Object => value.EnumerateObject()
                    .ToDictionary(p => p.Name, p => ConvertJsonValue(p.Value)),
                _ => value.GetRawText()
            };
        }

        // ─── Action Application ───────────────────────────────────────

        private record ActionResult(bool Success, string Message);

        private async Task<ActionResult> ApplyActionAsync(
            Layout layout,
            AiParsedAction action,
            Widget? resolvedWidget,
            CancellationToken ct)
        {
            return action.Type switch
            {
                "create" => await ApplyCreateAsync(layout, action, ct),
                "update" => await ApplyUpdateAsync(layout, action, resolvedWidget!, ct),
                "move" => ApplyMove(layout, action, resolvedWidget!),
                "resize" => ApplyResize(action, resolvedWidget!),
                "delete" => await ApplyDeleteAsync(layout, action, resolvedWidget!, ct),
                _ => new ActionResult(false, $"Unknown action type: '{action.Type}'.")
            };
        }

        private async Task<ActionResult> ApplyCreateAsync(
            Layout layout, AiParsedAction action, CancellationToken ct)
        {
            // Resolve the catalog entry (validator already confirmed it exists)
            var widgetType = action.WidgetType;
            var entry = _catalog.Get(widgetType ?? "");
            if (entry == null)
            {
                // Try alias resolution (validator may have resolved via widgetName)
                entry = _catalog.ResolveByNameOrAlias(widgetType ?? action.WidgetName ?? "");
                if (entry == null)
                    return new ActionResult(false, $"Widget type '{widgetType}' not found in catalog.");
                widgetType = entry.Type;
            }

            // Resolve position
            var (posX, posY, width, height) = PositionResolver.Resolve(
                action.SemanticPosition,
                action.Position,
                layout,
                entry,
                _catalog);

            // Build inputs: start with defaults, overlay user-provided values
            var inputs = BuildInputsWithDefaults(entry, action.Inputs);
            if (!string.IsNullOrWhiteSpace(action.Comment))
                inputs["aiComment"] = action.Comment!;

            var executionStrategy = _context.Database.CreateExecutionStrategy();

            await executionStrategy.ExecuteAsync(async () =>
            {
                // Create the widget entity
                var widget = WidgetPersistenceHelpers.CreateWidgetEntity(
                    layoutId: layout.Id,
                    type: widgetType,
                    posX: posX,
                    posY: posY,
                    width: width,
                    height: height,
                    comment: action.Comment);

                layout.Widgets ??= new List<Widget>();
                layout.Widgets.Add(widget);

                // Use a transaction so the widget row is rolled back if input persistence fails
                await using var tx = await _context.Database.BeginTransactionAsync(ct);

                // INVARIANT: Must persist widget first to get a valid Id before saving inputs
                await _context.SaveChangesAsync(ct);

                // Now save inputs (widget.Id is valid)
                if (inputs.Count > 0)
                {
                    var nullableInputs = inputs.ToDictionary(
                        kvp => kvp.Key,
                        kvp => (object?)kvp.Value);
                    WidgetPersistenceHelpers.SaveWidgetInputs(_context, widget, nullableInputs);
                    await _context.SaveChangesAsync(ct);
                }

                await tx.CommitAsync(ct);
            });

            return new ActionResult(true, $"Created {entry.Label} widget.");
        }

        private async Task<ActionResult> ApplyUpdateAsync(
            Layout layout, AiParsedAction action, Widget widget, CancellationToken ct)
        {
            // Load the widget's current input values so we preserve anything the AI didn't mention
            var currentInputLookup = await WidgetPersistenceHelpers.BuildInputLookupAsync(
                _context, new[] { widget.Id }, ct);
            var currentInputs = currentInputLookup.TryGetValue(widget.Id, out var existing)
                ? existing
                : new Dictionary<string, object?>();

            // Remove old input rows — they'll be replaced with the merged set
            await WidgetPersistenceHelpers.RemoveWidgetInputsAsync(_context, widget.Id, ct);

            // Start from current values, then overlay AI-provided values on top
            var mergedInputs = new Dictionary<string, object?>(currentInputs);
            if (action.Inputs != null)
            {
                foreach (var (key, value) in action.Inputs)
                    mergedInputs[key] = value;
            }

            if (!string.IsNullOrWhiteSpace(action.Comment))
                mergedInputs["aiComment"] = action.Comment;

            // Fill any still-missing keys with catalog defaults
            var entry = _catalog.Get(widget.Type ?? "");
            if (entry != null)
            {
                foreach (var req in entry.RequiredInputs.Concat(entry.OptionalInputs))
                {
                    if (!mergedInputs.ContainsKey(req.Key) && req.DefaultValue != null)
                        mergedInputs[req.Key] = req.DefaultValue;
                }
            }

            // Save merged inputs (widget already persisted — invariant satisfied)
            if (mergedInputs.Count > 0)
            {
                WidgetPersistenceHelpers.SaveWidgetInputs(_context, widget, mergedInputs);
            }

            // Update comment if provided
            if (action.Comment != null)
                widget.Comment = action.Comment;

            var label = entry?.Label ?? widget.Type ?? "widget";
            return new ActionResult(true, $"Updated {label} widget (ID {widget.Id}) configuration.");
        }

        private ActionResult ApplyMove(Layout layout, AiParsedAction action, Widget widget)
        {
            var (posX, posY) = PositionResolver.ResolveForMove(
                action.SemanticPosition,
                action.Position,
                layout,
                widget,
                _catalog);

            widget.PosX = posX;
            widget.PosY = posY;

            var entry = _catalog.Get(widget.Type ?? "");
            var label = entry?.Label ?? widget.Type ?? "widget";
            return new ActionResult(true, $"Moved {label} widget (ID {widget.Id}) to ({posX}, {posY}).");
        }

        private ActionResult ApplyResize(AiParsedAction action, Widget widget)
        {
            bool resized = false;

            // Handle semantic resize hints
            if (!string.IsNullOrWhiteSpace(action.SemanticPosition))
            {
                var hint = action.SemanticPosition.Trim().ToLowerInvariant();
                switch (hint)
                {
                    case "wider":
                        widget.Width = Math.Min(20, widget.Width + 3);
                        resized = true;
                        break;
                    case "narrower":
                        widget.Width = Math.Max(1, widget.Width - 3);
                        resized = true;
                        break;
                    case "taller":
                        widget.Height += 3;
                        resized = true;
                        break;
                    case "shorter":
                        widget.Height = Math.Max(1, widget.Height - 3);
                        resized = true;
                        break;
                    case "larger" or "bigger":
                        widget.Width = Math.Min(20, widget.Width + 3);
                        widget.Height += 3;
                        resized = true;
                        break;
                    case "smaller":
                        widget.Width = Math.Max(1, widget.Width - 3);
                        widget.Height = Math.Max(1, widget.Height - 3);
                        resized = true;
                        break;
                    default:
                        _logger.LogWarning("Unrecognised resize semantic hint: '{Hint}'", hint);
                        break;
                }
            }

            // Apply explicit size overrides
            if (action.Position?.Width is > 0)
            {
                widget.Width = Math.Min(20, action.Position.Width.Value);
                resized = true;
            }
            if (action.Position?.Height is > 0)
            {
                widget.Height = action.Position.Height.Value;
                resized = true;
            }

            if (!resized)
            {
                return new ActionResult(false,
                    "Could not understand the resize instruction. " +
                    "Try 'wider', 'taller', 'larger', 'smaller', 'narrower', or 'shorter'.");
            }

            var entry = _catalog.Get(widget.Type ?? "");
            var label = entry?.Label ?? widget.Type ?? "widget";
            return new ActionResult(true,
                $"Resized {label} widget (ID {widget.Id}) to {widget.Width}x{widget.Height}.");
        }

        private async Task<ActionResult> ApplyDeleteAsync(
            Layout layout, AiParsedAction action, Widget widget, CancellationToken ct)
        {
            // Remove inputs first
            await WidgetPersistenceHelpers.RemoveWidgetInputsAsync(_context, widget.Id, ct);

            // Remove widget from layout and context
            layout.Widgets?.Remove(widget);
            _context.Widgets.Remove(widget);

            var entry = _catalog.Get(widget.Type ?? "");
            var label = entry?.Label ?? widget.Type ?? "widget";
            return new ActionResult(true, $"Deleted {label} widget (ID {widget.Id}).");
        }

        // ─── Helpers ──────────────────────────────────────────────────

        private static Dictionary<string, object> BuildInputsWithDefaults(
            WidgetCatalogEntry entry,
            Dictionary<string, object>? providedInputs)
        {
            var result = new Dictionary<string, object>();

            // Start with defaults for required inputs
            foreach (var input in entry.RequiredInputs)
            {
                if (input.DefaultValue != null)
                    result[input.Key] = input.DefaultValue;
            }

            // Add defaults for optional inputs
            foreach (var input in entry.OptionalInputs)
            {
                if (input.DefaultValue != null)
                    result[input.Key] = input.DefaultValue;
            }

            // Overlay user-provided values (these take precedence)
            if (providedInputs != null)
            {
                foreach (var (key, value) in providedInputs)
                {
                    result[key] = value;
                }
            }

            return result;
        }

        private async Task<LayoutDto?> ReloadLayoutDtoAsync(int layoutId, CancellationToken ct)
        {
            var layout = await _context.Layouts
                .Include(l => l.Widgets)
                .Include(l => l.Boards)
                .FirstOrDefaultAsync(l => l.Id == layoutId, ct);

            if (layout == null) return null;

            var inputLookup = await WidgetPersistenceHelpers.BuildInputLookupAsync(
                _context, layout.Widgets.Select(w => w.Id), ct);

            return WidgetPersistenceHelpers.ToLayoutDto(layout, inputLookup);
        }

        private static AiCommandResponse Error(string message) =>
            new(Message: message,
                Success: false,
                RequiresClarification: false,
                ClarificationQuestion: null,
                Actions: new(),
                UpdatedLayout: null);
    }
}
