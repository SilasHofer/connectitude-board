using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Api.Data;
using Api.Extensions;
using Api.Hubs;
using Api.Models;
using Api.Repositories;
using Api.Services.AI.Abstractions;
using Api.Services.AI.Models;
using Api.Services.AI.Prompts;
using Microsoft.AspNetCore.SignalR;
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
        private static readonly JsonSerializerOptions TodoJsonOptions = new()
        {
            PropertyNameCaseInsensitive = true
        };

        private readonly CBoardsContext _context;
        private readonly IAiKernelFactory _kernelFactory;
        private readonly IWidgetCatalog _catalog;
        private readonly IAiValidator _validator;
        private readonly WidgetStateRepositoryRegistry _widgetStateRegistry;
        private readonly IHubContext<RemoteControlHub> _hub;
        private readonly ILogger<AiWidgetOrchestrator> _logger;

        public AiWidgetOrchestrator(
            CBoardsContext context,
            IAiKernelFactory kernelFactory,
            IWidgetCatalog catalog,
            IAiValidator validator,
            WidgetStateRepositoryRegistry widgetStateRegistry,
            IHubContext<RemoteControlHub> hub,
            ILogger<AiWidgetOrchestrator> logger)
        {
            _context = context;
            _kernelFactory = kernelFactory;
            _catalog = catalog;
            _validator = validator;
            _widgetStateRegistry = widgetStateRegistry;
            _hub = hub;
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

            var blockedCommandReason = AiSecurityGuard.GetBlockedCommandReason(request.Command);
            if (blockedCommandReason != null)
            {
                _logger.LogWarning("Blocked AI command by security guard: {Command}", request.Command);
                return Error(blockedCommandReason);
            }

            try
            {
                // 2. Load layout
                var layout = await _context.Layouts
                    .Include(l => l.Widgets)
                    .Include(l => l.Boards)
                    .FirstOrDefaultAsync(l => l.Name == request.LayoutName, ct);

                if (layout == null)
                    return Error($"Layout '{request.LayoutName}' not found.");

                var modelResponse = TryBuildDeterministicTodoResponse(layout, request.Command);
                if (modelResponse == null)
                {
                    // 3. Build AI context
                    var aiContext = await BuildContextAsync(layout, request.Command, ct);

                    // 4. Invoke Semantic Kernel
                    var rawResponse = await InvokeKernelAsync(aiContext, ct);
                    if (rawResponse == null)
                        return Error("AI model returned an empty response. Please try rephrasing your command.");

                    // 5. Parse model response into AiModelResponse wrapper
                    modelResponse = ParseModelResponse(rawResponse);
                    if (modelResponse == null)
                        return Error("Could not parse AI response. The model may have returned invalid JSON. Please try again.");
                }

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

                // 11. Broadcast the updated layout so other connected clients refresh
                if (updatedLayout != null)
                {
                    await _hub.NotifyLayoutUpdated(layout.Name, updatedLayout);
                }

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

        private async Task<AiContext> BuildContextAsync(Layout layout, string command, CancellationToken ct)
        {
            var inputLookup = await WidgetPersistenceHelpers.BuildInputLookupAsync(
                _context,
                (layout.Widgets ?? new List<Widget>()).Select(widget => widget.Id),
                ct);

            var boardId = layout.Id.ToString();
            var existingWidgets = new List<ExistingWidgetInfo>();
            foreach (var w in (layout.Widgets ?? new List<Widget>()).OrderBy(w => w.Id))
            {
                var entry = _catalog.Get(w.Type ?? "");
                var summary = BuildContentSummary(w, inputLookup)
                              ?? await BuildStateContentSummaryAsync(w, inputLookup, boardId);

                existingWidgets.Add(new ExistingWidgetInfo(
                    Id: w.Id,
                    Type: w.Type,
                    Label: entry?.Label ?? w.Type,
                    PosX: w.PosX,
                    PosY: w.PosY,
                    Width: w.Width,
                    Height: w.Height,
                    ContentSummary: summary));
            }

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

            // OpenAI occasionally returns transient 5xx errors (server_error, 503 overloaded, etc.).
            // Their docs recommend retrying with backoff — do up to 3 attempts.
            const int maxAttempts = 3;
            Exception? lastError = null;
            for (var attempt = 1; attempt <= maxAttempts; attempt++)
            {
                try
                {
                    var response = await chatService.GetChatMessageContentAsync(
                        chatHistory, cancellationToken: ct);

                    var content = response?.Content;
                    _logger.LogInformation("AI raw response: {Response}", content);
                    return content;
                }
                catch (Microsoft.SemanticKernel.HttpOperationException ex)
                    when (attempt < maxAttempts && IsRetryableStatus(ex.StatusCode))
                {
                    lastError = ex;
                    var delayMs = 500 * (int)Math.Pow(2, attempt - 1);
                    _logger.LogWarning(
                        "Transient OpenAI error (HTTP {Status}) on attempt {Attempt}/{Max}; retrying in {DelayMs}ms",
                        (int?)ex.StatusCode, attempt, maxAttempts, delayMs);
                    await Task.Delay(delayMs, ct);
                }
            }

            throw lastError ?? new InvalidOperationException("AI call failed without a captured error.");
        }

        private static bool IsRetryableStatus(System.Net.HttpStatusCode? status)
        {
            if (status == null) return true; // no status → treat as transient
            var code = (int)status.Value;
            return code == 408 || code == 429 || (code >= 500 && code < 600);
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
                    height: height);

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

            // Start from current values, then overlay AI-provided values on top
            var mergedInputs = new Dictionary<string, object?>(currentInputs);
            if (string.Equals(widget.Type, "todo", StringComparison.OrdinalIgnoreCase)
                && TryParseTodoAction(action.Inputs, out var todoAction))
            {
                var todoResult = ApplyTodoAction(mergedInputs, todoAction!);
                if (!todoResult.Success)
                    return new ActionResult(false, todoResult.Message);
            }

            if ((string.Equals(widget.Type, "five-s-custom-tasks", StringComparison.OrdinalIgnoreCase)
                    || string.Equals(widget.Type, "five-s", StringComparison.OrdinalIgnoreCase))
                && TryParseFiveSAction(action.Inputs, out var fiveSAction))
            {
                var fiveSResult = ApplyFiveSAction(mergedInputs, fiveSAction!);
                if (!fiveSResult.Success)
                    return new ActionResult(false, fiveSResult.Message);
            }

            string? calendarActionMessage = null;
            var isCalendarTarget = (widget.Type ?? string.Empty).StartsWith("calendar-", StringComparison.OrdinalIgnoreCase)
                                   || string.Equals(widget.Type, "calendar", StringComparison.OrdinalIgnoreCase)
                                   || string.Equals(widget.Type, "sqcdp", StringComparison.OrdinalIgnoreCase)
                                   || string.Equals(widget.Type, "green-cross", StringComparison.OrdinalIgnoreCase);
            if (isCalendarTarget && TryParseCalendarAction(action.Inputs, out var calendarAction))
            {
                var calendarResult = await ApplyCalendarActionAsync(layout, widget, mergedInputs, calendarAction!);
                if (!calendarResult.Success)
                    return calendarResult;
                calendarActionMessage = calendarResult.Message;
            }

            string? attendanceActionMessage = null;
            var isAttendanceTarget = (widget.Type ?? string.Empty).StartsWith("three-week-attendance", StringComparison.OrdinalIgnoreCase);
            if (isAttendanceTarget && TryParseAttendanceAction(action.Inputs, out var attendanceAction))
            {
                var attendanceResult = await ApplyAttendanceActionAsync(layout, widget, mergedInputs, attendanceAction!);
                if (!attendanceResult.Success)
                    return attendanceResult;
                attendanceActionMessage = attendanceResult.Message;
            }

            if (action.Inputs != null)
            {
                foreach (var (key, value) in action.Inputs)
                {
                    if (string.Equals(key, "todoAction", StringComparison.OrdinalIgnoreCase))
                        continue;
                    if (string.Equals(key, "fiveSAction", StringComparison.OrdinalIgnoreCase))
                        continue;
                    if (string.Equals(key, "calendarAction", StringComparison.OrdinalIgnoreCase))
                        continue;
                    if (string.Equals(key, "attendanceAction", StringComparison.OrdinalIgnoreCase))
                        continue;

                    mergedInputs[key] = value;
                }
            }

            if (!string.IsNullOrWhiteSpace(action.Comment))
            {
                if (TryGetWidgetStateCommentTarget(layout, widget, mergedInputs, out var stateType, out var stateWidgetId, out var stateBoardId))
                {
                    await AppendCommentToWidgetStateAsync(stateType, stateBoardId, stateWidgetId, action.Comment!);
                }
                else
                {
                    mergedInputs["aiComment"] = action.Comment;
                }
            }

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

            // Remove old input rows — they'll be replaced with the merged set
            await WidgetPersistenceHelpers.RemoveWidgetInputsAsync(_context, widget.Id, ct);

            // Save merged inputs (widget already persisted — invariant satisfied)
            if (mergedInputs.Count > 0)
            {
                WidgetPersistenceHelpers.SaveWidgetInputs(_context, widget, mergedInputs);
            }

            var label = entry?.Label ?? widget.Type ?? "widget";
            if (!string.IsNullOrWhiteSpace(calendarActionMessage))
            {
                return new ActionResult(true, $"{label}: {calendarActionMessage}");
            }
            if (!string.IsNullOrWhiteSpace(attendanceActionMessage))
            {
                return new ActionResult(true, $"{label}: {attendanceActionMessage}");
            }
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

            // Resolve per-widget state stores before removing the widget — the inputs map
            // holds the frontend widgetId used as the state primary key.
            var inputLookup = await WidgetPersistenceHelpers.BuildInputLookupAsync(
                _context, new[] { widget.Id }, ct);
            var widgetInputs = inputLookup.TryGetValue(widget.Id, out var existing)
                ? existing
                : new Dictionary<string, object?>();

            await PurgeWidgetStateAsync(layout, widget, widgetInputs);

            // Remove widget from layout and context
            layout.Widgets?.Remove(widget);
            _context.Widgets.Remove(widget);

            var entry = _catalog.Get(widget.Type ?? "");
            var label = entry?.Label ?? widget.Type ?? "widget";
            return new ActionResult(true, $"Deleted {label} widget (ID {widget.Id}).");
        }

        private async Task PurgeWidgetStateAsync(
            Layout layout,
            Widget widget,
            Dictionary<string, object?> widgetInputs)
        {
            string? frontendWidgetId = null;
            if (widgetInputs.TryGetValue("widgetId", out var raw))
                frontendWidgetId = ParseInputString(raw);

            if (string.IsNullOrWhiteSpace(frontendWidgetId))
                return;

            var boardId = layout.Id.ToString();
            var rawType = widget.Type ?? string.Empty;

            // SQCDP bundles five sub-widgets; each has its own state row keyed by suffixed id.
            if (string.Equals(rawType, "sqcdp", StringComparison.OrdinalIgnoreCase))
            {
                var pairs = new (string repo, string suffix)[]
                {
                    ("green-cross", "-safety"),
                    ("calendar", "-quality"),
                    ("calendar", "-cost"),
                    ("calendar", "-delivery"),
                    ("calendar", "-people"),
                };
                foreach (var (repoKey, suffix) in pairs)
                {
                    var repo = _widgetStateRegistry.Get(repoKey);
                    if (repo != null)
                        await repo.DeleteAsync(boardId, frontendWidgetId + suffix);
                }
                return;
            }

            var stateRepoKey = rawType switch
            {
                var t when t.StartsWith("calendar-", StringComparison.OrdinalIgnoreCase) => "calendar",
                "calendar" => "calendar",
                "green-cross" => "green-cross",
                "todo" => "todo",
                "five-s" => "five-s",
                "five-s-custom-tasks" => "five-s-custom-tasks",
                var t when t.StartsWith("three-week-attendance", StringComparison.OrdinalIgnoreCase) => "three-week-attendance",
                _ => null
            };

            if (stateRepoKey == null) return;

            var targetRepo = _widgetStateRegistry.Get(stateRepoKey);
            if (targetRepo != null)
                await targetRepo.DeleteAsync(boardId, frontendWidgetId);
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

        private static bool TryGetWidgetStateCommentTarget(
            Layout layout,
            Widget widget,
            Dictionary<string, object?> mergedInputs,
            out string widgetType,
            out string widgetId,
            out string boardId)
        {
            widgetType = string.Empty;
            widgetId = string.Empty;
            boardId = layout.Id.ToString();

            var rawType = widget.Type ?? string.Empty;
            if (string.Equals(rawType, "green-cross", StringComparison.OrdinalIgnoreCase))
            {
                widgetType = "green-cross";
            }
            else if (rawType.StartsWith("calendar-", StringComparison.OrdinalIgnoreCase)
                     || string.Equals(rawType, "calendar", StringComparison.OrdinalIgnoreCase))
            {
                widgetType = "calendar";
            }
            else
            {
                return false;
            }

            if (mergedInputs.TryGetValue("widgetId", out var widgetIdValue))
            {
                var parsedId = ParseInputString(widgetIdValue);
                if (!string.IsNullOrWhiteSpace(parsedId))
                {
                    widgetId = parsedId;
                    return true;
                }
            }

            return false;
        }

        private async Task AppendCommentToWidgetStateAsync(
            string widgetType,
            string boardId,
            string widgetId,
            string comment)
        {
            var repo = _widgetStateRegistry.Get(widgetType);
            if (repo == null)
                return;

            var existingJson = await repo.GetAsync(boardId, widgetId);
            var root = !string.IsNullOrWhiteSpace(existingJson)
                ? JsonNode.Parse(existingJson!) as JsonObject ?? new JsonObject()
                : new JsonObject();

            var dayKey = DateTime.UtcNow.ToString("yyyy-MM-dd");
            var dayNode = root[dayKey] as JsonObject ?? new JsonObject();
            dayNode["value"] ??= string.Empty;

            var commentsNode = dayNode["comments"] as JsonArray ?? new JsonArray();
            var normalized = comment.Trim();
            var exists = commentsNode.Any(node =>
            {
                var title = node?["title"]?.GetValue<string>();
                return !string.IsNullOrWhiteSpace(title)
                    && string.Equals(title.Trim(), normalized, StringComparison.OrdinalIgnoreCase);
            });

            if (!exists)
            {
                commentsNode.Add(new JsonObject
                {
                    ["id"] = $"ai-comment-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
                    ["title"] = normalized,
                    ["description"] = string.Empty,
                    ["dayKey"] = dayKey,
                    ["order"] = commentsNode.Count,
                    ["createdAt"] = DateTime.UtcNow.ToString("O"),
                });
            }

            dayNode["comments"] = commentsNode;
            root[dayKey] = dayNode;

            await repo.SaveAsync(boardId, widgetId, root.ToJsonString());

            var payload = JsonSerializer.Deserialize<JsonElement>(root.ToJsonString());
            await _hub.NotifyWidgetUpdated(boardId, widgetType, nodeId: widgetId, data: payload, widgetId: widgetId);
        }

        private async Task TryNotifyLayoutUpdatedAsync(string layoutName, LayoutDto updatedLayout)
        {
            try
            {
                await _hub.NotifyLayoutUpdated(layoutName, updatedLayout);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to broadcast layout update for layout '{LayoutName}'", layoutName);
            }
        }

        private static string? ParseInputString(object? value)
        {
            if (value == null)
                return null;

            if (value is string text)
                return text;

            if (value is JsonElement element)
            {
                if (element.ValueKind == JsonValueKind.String)
                    return element.GetString();
                return element.ToString();
            }

            return value.ToString();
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

        private async Task<string?> BuildStateContentSummaryAsync(
            Widget widget,
            Dictionary<int, Dictionary<string, object?>> inputLookup,
            string boardId)
        {
            // For three-week-attendance widgets, include the people roster so the AI can
            // match first names correctly and notice same-first-name collisions.
            var rawType = widget.Type ?? string.Empty;
            if (!rawType.StartsWith("three-week-attendance", StringComparison.OrdinalIgnoreCase))
                return null;

            if (!inputLookup.TryGetValue(widget.Id, out var inputs)
                || !inputs.TryGetValue("widgetId", out var widgetIdRaw))
            {
                return null;
            }

            var widgetId = ParseInputString(widgetIdRaw);
            if (string.IsNullOrWhiteSpace(widgetId)) return null;

            var repo = _widgetStateRegistry.Get("three-week-attendance");
            if (repo == null) return null;

            try
            {
                var json = await repo.GetAsync(boardId, widgetId!);
                if (string.IsNullOrWhiteSpace(json)) return "No attendance data yet.";

                var root = JsonNode.Parse(json!) as JsonObject;
                if (root?["people"] is not JsonArray people || people.Count == 0)
                    return "No people configured yet.";

                var names = people.OfType<JsonObject>()
                    .Select(p => p["name"]?.GetValue<string>() ?? string.Empty)
                    .Where(n => !string.IsNullOrWhiteSpace(n))
                    .ToList();

                if (names.Count == 0) return "No people configured yet.";

                // Detect same-first-name collisions so the AI knows when it must use a last name.
                var byFirst = names
                    .GroupBy(n => n.Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? string.Empty, StringComparer.OrdinalIgnoreCase)
                    .Where(g => g.Count() > 1 && !string.IsNullOrWhiteSpace(g.Key))
                    .Select(g => $"[ambiguous first name '{g.Key}': {string.Join(", ", g)}]")
                    .ToList();

                var roster = $"People: {string.Join(", ", names)}";
                return byFirst.Count == 0 ? roster : $"{roster}; {string.Join("; ", byFirst)}";
            }
            catch
            {
                return null;
            }
        }

        private static string? BuildContentSummary(
            Widget widget,
            Dictionary<int, Dictionary<string, object?>> inputLookup)
        {
            if (string.Equals(widget.Type, "todo", StringComparison.OrdinalIgnoreCase))
            {
                if (!inputLookup.TryGetValue(widget.Id, out var inputs)
                    || !inputs.TryGetValue("boardData", out var boardRaw))
                {
                    return "No tasks yet.";
                }

                var board = DeserializeTodoBoard(boardRaw);
                var tasks = board.Columns
                    .SelectMany(column => column.Tasks.Select(task => $"{column.Name}: {task.Title}"))
                    .Take(6)
                    .ToList();

                return tasks.Count == 0 ? "No tasks yet." : string.Join("; ", tasks);
            }

            if (string.Equals(widget.Type, "five-s-custom-tasks", StringComparison.OrdinalIgnoreCase)
                || string.Equals(widget.Type, "five-s", StringComparison.OrdinalIgnoreCase))
            {
                if (!inputLookup.TryGetValue(widget.Id, out var inputs)
                    || !inputs.TryGetValue("boardData", out var boardRaw))
                {
                    return "No audit items yet.";
                }

                var board = DeserializeFiveSBoard(boardRaw);
                var summaryItems = board.AuditItems
                    .SelectMany(item => item.TaskDefinitions.Select(task => $"{task.Category}/{item.Area}: {task.Name}"))
                    .Take(6)
                    .ToList();

                return summaryItems.Count == 0 ? "No audit items yet." : string.Join("; ", summaryItems);
            }

            return null;
        }

        private static bool TryParseTodoAction(
            Dictionary<string, object>? inputs,
            out TodoActionPayload? todoAction)
        {
            todoAction = null;
            if (inputs == null
                || !inputs.TryGetValue("todoAction", out var rawAction)
                || rawAction == null)
            {
                return false;
            }

            try
            {
                todoAction = JsonSerializer.Deserialize<TodoActionPayload>(
                    JsonSerializer.Serialize(rawAction),
                    TodoJsonOptions);
                return todoAction != null && !string.IsNullOrWhiteSpace(todoAction.Operation);
            }
            catch
            {
                return false;
            }
        }

        private static AiModelResponse? TryBuildDeterministicTodoResponse(Layout layout, string command)
        {
            var todoWidgets = (layout.Widgets ?? new List<Widget>())
                .Where(widget => string.Equals(widget.Type, "todo", StringComparison.OrdinalIgnoreCase))
                .OrderBy(widget => widget.Id)
                .ToList();

            if (todoWidgets.Count != 1)
                return null;

            var parsed = ParseTodoCommand(command);
            if (parsed == null)
                return null;

            return new AiModelResponse(
                RequiresClarification: false,
                ClarificationQuestion: null,
                Actions: new List<AiParsedAction>
                {
                    new(
                        Type: "update",
                        WidgetType: "todo",
                        WidgetId: todoWidgets[0].Id,
                        WidgetName: null,
                        Comment: null,
                        Inputs: new Dictionary<string, object>
                        {
                            ["todoAction"] = new Dictionary<string, object?>
                            {
                                ["operation"] = parsed.Operation,
                                ["taskId"] = parsed.TaskId,
                                ["matchText"] = parsed.MatchText,
                                ["title"] = parsed.Title,
                                ["description"] = parsed.Description,
                                ["status"] = parsed.Status,
                                ["assignees"] = parsed.Assignees ?? new List<string>()
                            }
                        },
                        SemanticPosition: null,
                        Position: null)
                });
        }

        private static TodoActionPayload? ParseTodoCommand(string command)
        {
            if (string.IsNullOrWhiteSpace(command))
                return null;

            var normalized = command.Trim();
            var lower = normalized.ToLowerInvariant();

            if ((lower.Contains("add") || lower.Contains("create"))
                && lower.Contains("task"))
            {
                var title = ExtractQuotedOrNamedValue(normalized);
                if (string.IsNullOrWhiteSpace(title))
                    return null;

                return new TodoActionPayload
                {
                    Operation = "create",
                    Title = title,
                    Status = ExtractStatus(lower) ?? "todo",
                    Assignees = ExtractAssignees(normalized)
                };
            }

            if ((lower.Contains("delete") || lower.Contains("remove"))
                && !lower.Contains("widget"))
            {
                var matchText = ExtractQuotedOrNamedValue(normalized);
                if (string.IsNullOrWhiteSpace(matchText))
                    return null;

                return new TodoActionPayload
                {
                    Operation = "delete",
                    MatchText = matchText
                };
            }

            if (lower.Contains("mark ") || lower.Contains("move ") || lower.Contains("set status"))
            {
                var matchText = ExtractQuotedOrNamedValue(normalized);
                var status = ExtractStatus(lower);
                if (string.IsNullOrWhiteSpace(matchText) || string.IsNullOrWhiteSpace(status))
                    return null;

                return new TodoActionPayload
                {
                    Operation = "update",
                    MatchText = matchText,
                    Status = status
                };
            }

            if (lower.Contains("assign "))
            {
                var matchText = ExtractQuotedOrNamedValue(normalized);
                var assignees = ExtractAssignees(normalized);
                if (string.IsNullOrWhiteSpace(matchText) || assignees.Count == 0)
                    return null;

                return new TodoActionPayload
                {
                    Operation = "update",
                    MatchText = matchText,
                    Assignees = assignees
                };
            }

            if (lower.Contains("rename ") || lower.Contains("change "))
            {
                var quotedValues = Regex.Matches(normalized, "\"([^\"]+)\"|'([^']+)'")
                    .Select(match => match.Groups[1].Success ? match.Groups[1].Value : match.Groups[2].Value)
                    .Where(value => !string.IsNullOrWhiteSpace(value))
                    .ToList();

                if (quotedValues.Count >= 2)
                {
                    return new TodoActionPayload
                    {
                        Operation = "update",
                        MatchText = quotedValues[0],
                        Title = quotedValues[1]
                    };
                }
            }

            return null;
        }

        private static string? ExtractQuotedOrNamedValue(string command)
        {
            var quoted = Regex.Match(command, "\"([^\"]+)\"|'([^']+)'");
            if (quoted.Success)
                return quoted.Groups[1].Success ? quoted.Groups[1].Value : quoted.Groups[2].Value;

            var named = Regex.Match(command, @"(?:called|named|title[d]?|task)\s+([A-Za-z0-9 _-]+)", RegexOptions.IgnoreCase);
            if (named.Success)
                return named.Groups[1].Value.Trim().TrimEnd('.', ',');

            return null;
        }

        private static string? ExtractStatus(string lowerCommand)
        {
            if (lowerCommand.Contains("doing") || lowerCommand.Contains("in progress"))
                return "doing";
            if (lowerCommand.Contains("done") || lowerCommand.Contains("complete"))
                return "done";
            if (lowerCommand.Contains("todo") || lowerCommand.Contains("to do"))
                return "todo";

            return null;
        }

        private static List<string> ExtractAssignees(string command)
        {
            var assignMatch = Regex.Match(command, @"assign(?:ed)?(?:\s+\w+)*\s+to\s+(.+)$", RegexOptions.IgnoreCase);
            if (!assignMatch.Success)
            {
                assignMatch = Regex.Match(command, @"(?:owner|assignee)\s+(?:should\s+be|is)\s+(.+)$", RegexOptions.IgnoreCase);
            }
            if (!assignMatch.Success)
                return new List<string>();

            return assignMatch.Groups[1].Value
                .Split(new[] { ",", " and " }, StringSplitOptions.RemoveEmptyEntries)
                .Select(value => value.Trim().Trim('"', '\'', '.', ','))
                .Where(value => !string.IsNullOrWhiteSpace(value))
                .ToList();
        }

        private static TodoMutationResult ApplyTodoAction(
            Dictionary<string, object?> mergedInputs,
            TodoActionPayload todoAction)
        {
            var board = DeserializeTodoBoard(
                mergedInputs.TryGetValue("boardData", out var boardRaw) ? boardRaw : null);

            EnsureTodoColumns(board);

            var normalizedOperation = NormalizeKey(todoAction.Operation);
            return normalizedOperation switch
            {
                "create" => CreateTodoTask(board, mergedInputs, todoAction),
                "update" or "updatetext" or "updatestatus" or "updateassignee" or "updateassignees" => UpdateTodoTask(board, mergedInputs, todoAction),
                "delete" => DeleteTodoTask(board, mergedInputs, todoAction),
                _ => new TodoMutationResult(false, $"Unsupported todo operation '{todoAction.Operation}'.")
            };
        }

        private static TodoMutationResult CreateTodoTask(
            TodoBoardState board,
            Dictionary<string, object?> mergedInputs,
            TodoActionPayload todoAction)
        {
            if (string.IsNullOrWhiteSpace(todoAction.Title))
                return new TodoMutationResult(false, "TODO creation requires a title.");

            var duplicate = board.Columns
                .SelectMany(column => column.Tasks)
                .FirstOrDefault(task =>
                    string.Equals(NormalizeKey(task.Title), NormalizeKey(todoAction.Title), StringComparison.Ordinal));

            if (duplicate != null)
                return new TodoMutationResult(true, $"TODO '{duplicate.Title}' already exists.");

            var targetColumn = GetColumnForStatus(board, todoAction.Status);
            var users = MergeTodoUsers(ExtractTodoUsers(mergedInputs), todoAction.Assignees);
            var assignees = BuildTodoUsers(users, todoAction.Assignees);
            var timestamp = DateTime.UtcNow.ToString("O");

            targetColumn.Tasks.Add(new TodoTaskState
            {
                Id = $"task-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
                Title = todoAction.Title!,
                Description = todoAction.Description ?? string.Empty,
                Order = targetColumn.Tasks.Count,
                CreatedAt = timestamp,
                UpdatedAt = timestamp,
                Assignees = assignees,
            });

            UpdateTodoColumnOrders(board);
            mergedInputs["boardData"] = board;
            mergedInputs["availableUsersInput"] = users;

            return new TodoMutationResult(true, $"Created TODO '{todoAction.Title}'.");
        }

        private static TodoMutationResult UpdateTodoTask(
            TodoBoardState board,
            Dictionary<string, object?> mergedInputs,
            TodoActionPayload todoAction)
        {
            var located = FindTodoTask(board, todoAction);
            if (located == null)
                return new TodoMutationResult(false, "Could not find the TODO task to update.");

            var (sourceColumn, task) = located.Value;
            var users = MergeTodoUsers(ExtractTodoUsers(mergedInputs), todoAction.Assignees, task.Assignees);

            if (!string.IsNullOrWhiteSpace(todoAction.Title))
                task.Title = todoAction.Title!;

            if (todoAction.Description != null)
                task.Description = todoAction.Description;

            if (todoAction.Assignees != null)
                task.Assignees = BuildTodoUsers(users, todoAction.Assignees);

            if (!string.IsNullOrWhiteSpace(todoAction.Status))
            {
                var targetColumn = GetColumnForStatus(board, todoAction.Status);
                if (!ReferenceEquals(sourceColumn, targetColumn))
                {
                    sourceColumn.Tasks.Remove(task);
                    targetColumn.Tasks.Add(task);
                }
            }

            task.UpdatedAt = DateTime.UtcNow.ToString("O");
            UpdateTodoColumnOrders(board);
            mergedInputs["boardData"] = board;
            mergedInputs["availableUsersInput"] = users;

            return new TodoMutationResult(true, $"Updated TODO '{task.Title}'.");
        }

        private static TodoMutationResult DeleteTodoTask(
            TodoBoardState board,
            Dictionary<string, object?> mergedInputs,
            TodoActionPayload todoAction)
        {
            var located = FindTodoTask(board, todoAction);
            if (located == null)
                return new TodoMutationResult(false, "Could not find the TODO task to delete.");

            var (column, task) = located.Value;
            column.Tasks.Remove(task);
            UpdateTodoColumnOrders(board);
            mergedInputs["boardData"] = board;

            return new TodoMutationResult(true, $"Deleted TODO '{task.Title}'.");
        }

        private static (TodoColumnState Column, TodoTaskState Task)? FindTodoTask(
            TodoBoardState board,
            TodoActionPayload todoAction)
        {
            foreach (var column in board.Columns)
            {
                var task = column.Tasks.FirstOrDefault(entry =>
                    (!string.IsNullOrWhiteSpace(todoAction.TaskId) && entry.Id == todoAction.TaskId)
                    || (!string.IsNullOrWhiteSpace(todoAction.MatchText)
                        && NormalizeKey(entry.Title).Contains(NormalizeKey(todoAction.MatchText), StringComparison.Ordinal))
                    || (!string.IsNullOrWhiteSpace(todoAction.Title)
                        && NormalizeKey(entry.Title).Contains(NormalizeKey(todoAction.Title), StringComparison.Ordinal)));

                if (task != null)
                    return (column, task);
            }

            return null;
        }

        private static TodoBoardState DeserializeTodoBoard(object? rawBoard)
        {
            if (rawBoard == null)
                return CreateDefaultTodoBoard();

            try
            {
                var board = JsonSerializer.Deserialize<TodoBoardState>(
                    JsonSerializer.Serialize(rawBoard),
                    TodoJsonOptions);
                return board ?? CreateDefaultTodoBoard();
            }
            catch
            {
                return CreateDefaultTodoBoard();
            }
        }

        private static TodoBoardState CreateDefaultTodoBoard() =>
            new()
            {
                Id = "1",
                Name = "My Todo Board",
                Columns = new List<TodoColumnState>
                {
                    new() { Id = "col-1", Name = "To Do", Order = 0, Tasks = new List<TodoTaskState>() },
                    new() { Id = "col-2", Name = "Doing", Order = 1, Tasks = new List<TodoTaskState>() },
                    new() { Id = "col-3", Name = "Done", Order = 2, Tasks = new List<TodoTaskState>() },
                }
            };

        private static void EnsureTodoColumns(TodoBoardState board)
        {
            board.Columns ??= new List<TodoColumnState>();
            if (board.Columns.Count > 0)
                return;

            board.Columns.AddRange(CreateDefaultTodoBoard().Columns);
        }

        private static TodoColumnState GetColumnForStatus(TodoBoardState board, string? status)
        {
            var normalized = NormalizeKey(status);
            return normalized switch
            {
                "doing" or "inprogress" => board.Columns.First(column => column.Id == "col-2"),
                "done" or "completed" => board.Columns.First(column => column.Id == "col-3"),
                _ => board.Columns.First(column => column.Id == "col-1"),
            };
        }

        private static void UpdateTodoColumnOrders(TodoBoardState board)
        {
            foreach (var column in board.Columns.OrderBy(column => column.Order))
            {
                for (var index = 0; index < column.Tasks.Count; index++)
                {
                    column.Tasks[index].Order = index;
                }
            }
        }

        private static List<TodoUserState> ExtractTodoUsers(Dictionary<string, object?> inputs)
        {
            if (!inputs.TryGetValue("availableUsersInput", out var rawUsers) || rawUsers == null)
                return new List<TodoUserState>();

            try
            {
                return JsonSerializer.Deserialize<List<TodoUserState>>(
                    JsonSerializer.Serialize(rawUsers),
                    TodoJsonOptions) ?? new List<TodoUserState>();
            }
            catch
            {
                return new List<TodoUserState>();
            }
        }

        private static List<TodoUserState> MergeTodoUsers(
            IEnumerable<TodoUserState>? existingUsers,
            IEnumerable<string>? requestedNames,
            IEnumerable<TodoUserState>? existingAssignees = null)
        {
            var users = new Dictionary<string, TodoUserState>(StringComparer.OrdinalIgnoreCase);

            foreach (var user in existingUsers ?? Enumerable.Empty<TodoUserState>())
                users[user.Name] = user;

            foreach (var user in existingAssignees ?? Enumerable.Empty<TodoUserState>())
                users[user.Name] = user;

            foreach (var name in requestedNames ?? Enumerable.Empty<string>())
            {
                if (string.IsNullOrWhiteSpace(name))
                    continue;

                if (!users.ContainsKey(name.Trim()))
                {
                    users[name.Trim()] = new TodoUserState
                    {
                        Id = NormalizeKey(name),
                        Name = name.Trim()
                    };
                }
            }

            return users.Values.OrderBy(user => user.Name).ToList();
        }

        private static List<TodoUserState>? BuildTodoUsers(
            IEnumerable<TodoUserState> availableUsers,
            IEnumerable<string>? requestedNames)
        {
            if (requestedNames == null)
                return null;

            var requested = requestedNames
                .Where(name => !string.IsNullOrWhiteSpace(name))
                .Select(name => name.Trim())
                .ToHashSet(StringComparer.OrdinalIgnoreCase);

            return availableUsers
                .Where(user => requested.Contains(user.Name))
                .Select(user => new TodoUserState { Id = user.Id, Name = user.Name })
                .ToList();
        }

        private static string NormalizeKey(string? value) =>
            new((value ?? string.Empty)
                .Trim()
                .ToLowerInvariant()
                .Where(char.IsLetterOrDigit)
                .ToArray());

        private sealed record TodoMutationResult(bool Success, string Message);

        private sealed class TodoActionPayload
        {
            public string? Operation { get; set; }
            public string? TaskId { get; set; }
            public string? MatchText { get; set; }
            public string? Title { get; set; }
            public string? Description { get; set; }
            public string? Status { get; set; }
            public List<string>? Assignees { get; set; }
        }

        private sealed class TodoBoardState
        {
            [JsonPropertyName("id")]
            public string Id { get; set; } = "1";
            [JsonPropertyName("name")]
            public string Name { get; set; } = "My Todo Board";
            [JsonPropertyName("columns")]
            public List<TodoColumnState> Columns { get; set; } = new();
        }

        private sealed class TodoColumnState
        {
            [JsonPropertyName("id")]
            public string Id { get; set; } = string.Empty;
            [JsonPropertyName("name")]
            public string Name { get; set; } = string.Empty;
            [JsonPropertyName("order")]
            public int Order { get; set; }
            [JsonPropertyName("tasks")]
            public List<TodoTaskState> Tasks { get; set; } = new();
        }

        private sealed class TodoTaskState
        {
            [JsonPropertyName("id")]
            public string Id { get; set; } = string.Empty;
            [JsonPropertyName("title")]
            public string Title { get; set; } = string.Empty;
            [JsonPropertyName("description")]
            public string Description { get; set; } = string.Empty;
            [JsonPropertyName("order")]
            public int Order { get; set; }
            [JsonPropertyName("createdAt")]
            public string? CreatedAt { get; set; }
            [JsonPropertyName("updatedAt")]
            public string? UpdatedAt { get; set; }
            [JsonPropertyName("assignees")]
            public List<TodoUserState>? Assignees { get; set; }
        }

        private sealed class TodoUserState
        {
            [JsonPropertyName("id")]
            public string Id { get; set; } = string.Empty;
            [JsonPropertyName("name")]
            public string Name { get; set; } = string.Empty;
        }

        // ─── 5S Action Helpers ────────────────────────────────────────

        private static bool TryParseFiveSAction(
            Dictionary<string, object>? inputs,
            out FiveSActionPayload? fiveSAction)
        {
            fiveSAction = null;
            if (inputs == null
                || !inputs.TryGetValue("fiveSAction", out var rawAction)
                || rawAction == null)
            {
                return false;
            }

            try
            {
                fiveSAction = JsonSerializer.Deserialize<FiveSActionPayload>(
                    JsonSerializer.Serialize(rawAction),
                    TodoJsonOptions);
                return fiveSAction != null && !string.IsNullOrWhiteSpace(fiveSAction.Operation);
            }
            catch
            {
                return false;
            }
        }

        // ─── Calendar Action Helpers ──────────────────────────────────

        private static bool TryParseCalendarAction(
            Dictionary<string, object>? inputs,
            out CalendarActionPayload? calendarAction)
        {
            calendarAction = null;
            if (inputs == null
                || !inputs.TryGetValue("calendarAction", out var rawAction)
                || rawAction == null)
            {
                return false;
            }

            try
            {
                calendarAction = JsonSerializer.Deserialize<CalendarActionPayload>(
                    JsonSerializer.Serialize(rawAction),
                    TodoJsonOptions);
                return calendarAction != null && !string.IsNullOrWhiteSpace(calendarAction.Operation);
            }
            catch
            {
                return false;
            }
        }

        private static bool TryResolveCalendarStateTarget(
            Widget widget,
            Dictionary<string, object?> mergedInputs,
            CalendarActionPayload calendarAction,
            out string stateRepoType,
            out string widgetStateId,
            out string failureReason)
        {
            stateRepoType = string.Empty;
            widgetStateId = string.Empty;
            failureReason = string.Empty;

            string? baseWidgetId = null;
            if (mergedInputs.TryGetValue("widgetId", out var widgetIdValue))
            {
                baseWidgetId = ParseInputString(widgetIdValue);
            }

            if (string.IsNullOrWhiteSpace(baseWidgetId))
            {
                failureReason = "Widget is missing a widgetId — cannot locate its state.";
                return false;
            }

            var rawType = widget.Type ?? string.Empty;
            if (string.Equals(rawType, "sqcdp", StringComparison.OrdinalIgnoreCase))
            {
                var pillar = NormalizeKey(calendarAction.Pillar);
                switch (pillar)
                {
                    case "safety":
                        stateRepoType = "green-cross";
                        widgetStateId = baseWidgetId + "-safety";
                        return true;
                    case "quality":
                        stateRepoType = "calendar";
                        widgetStateId = baseWidgetId + "-quality";
                        return true;
                    case "cost":
                        stateRepoType = "calendar";
                        widgetStateId = baseWidgetId + "-cost";
                        return true;
                    case "delivery":
                        stateRepoType = "calendar";
                        widgetStateId = baseWidgetId + "-delivery";
                        return true;
                    case "people":
                        stateRepoType = "calendar";
                        widgetStateId = baseWidgetId + "-people";
                        return true;
                    default:
                        failureReason = "SQCDP actions require pillar: safety, quality, cost, delivery, or people.";
                        return false;
                }
            }

            if (string.Equals(rawType, "green-cross", StringComparison.OrdinalIgnoreCase))
            {
                stateRepoType = "green-cross";
                widgetStateId = baseWidgetId!;
                return true;
            }

            stateRepoType = "calendar";
            widgetStateId = baseWidgetId!;
            return true;
        }

        private async Task<ActionResult> ApplyCalendarActionAsync(
            Layout layout,
            Widget widget,
            Dictionary<string, object?> mergedInputs,
            CalendarActionPayload calendarAction)
        {
            if (!TryResolveCalendarStateTarget(widget, mergedInputs, calendarAction, out var stateRepoType, out var stateWidgetId, out var resolveError))
            {
                return new ActionResult(false, resolveError);
            }

            // Standalone calendars honor useApi — API mode means the values come from Connectitude
            // and saved values get overwritten on the next loadMonth(). Green-cross doesn't have
            // an API-mode concept, and SQCDP sub-calendars default to useApi=false in the UI.
            var rawType = widget.Type ?? string.Empty;
            var isStandaloneCalendar = rawType.StartsWith("calendar-", StringComparison.OrdinalIgnoreCase)
                                       || string.Equals(rawType, "calendar", StringComparison.OrdinalIgnoreCase);
            if (isStandaloneCalendar && IsUseApiTrue(mergedInputs))
            {
                return new ActionResult(false,
                    "This calendar is in API mode — its values come from Connectitude and cannot be edited by the assistant. Turn off API mode to let the assistant set day statuses.");
            }

            var normalizedOperation = NormalizeKey(calendarAction.Operation);
            if (normalizedOperation != "setdaystatus"
                && normalizedOperation != "setstatus"
                && normalizedOperation != "cleardaystatus"
                && normalizedOperation != "clearday"
                && normalizedOperation != "clear")
            {
                return new ActionResult(false, $"Unsupported calendar operation '{calendarAction.Operation}'.");
            }

            var isClear = normalizedOperation is "cleardaystatus" or "clearday" or "clear";
            var isGreenCross = string.Equals(stateRepoType, "green-cross", StringComparison.OrdinalIgnoreCase);

            var targetDates = new List<string>();
            if (calendarAction.Dates != null)
            {
                foreach (var candidate in calendarAction.Dates)
                {
                    if (TryParseDateKey(candidate, out var parsed) && !targetDates.Contains(parsed))
                        targetDates.Add(parsed);
                }
            }

            if (!string.IsNullOrWhiteSpace(calendarAction.Date)
                && TryParseDateKey(calendarAction.Date, out var primary)
                && !targetDates.Contains(primary))
            {
                targetDates.Add(primary);
            }

            if (targetDates.Count == 0)
            {
                targetDates.Add(DateTime.UtcNow.ToString("yyyy-MM-dd"));
            }

            double? valueToWrite = null;
            if (!isClear)
            {
                var normalizedStatus = NormalizeKey(calendarAction.Status);
                if (normalizedStatus != "good" && normalizedStatus != "ok" && normalizedStatus != "bad")
                {
                    return new ActionResult(false, "setDayStatus requires status: good, ok, or bad.");
                }

                if (isGreenCross)
                {
                    // Green cross encodes status as fixed ints (1=good, 2=ok, 3=bad) — see GreenCross.applyStatus.
                    valueToWrite = normalizedStatus switch
                    {
                        "good" => 1,
                        "ok" => 2,
                        _ => 3
                    };
                }
                else
                {
                    // Calendar derives status from thresholds — pick a value that falls in the right bucket.
                    var thresholdGood = ReadNumericInput(mergedInputs, "thresholdGood", 100);
                    var thresholdBad = ReadNumericInput(mergedInputs, "thresholdBad", 80);

                    valueToWrite = normalizedStatus switch
                    {
                        "good" => thresholdGood,
                        "bad" => thresholdBad,
                        _ => (thresholdGood + thresholdBad) / 2.0
                    };
                }
            }

            var repo = _widgetStateRegistry.Get(stateRepoType);
            if (repo == null)
            {
                return new ActionResult(false, $"State repository for '{stateRepoType}' is not registered.");
            }

            var boardId = layout.Id.ToString();
            var existingJson = await repo.GetAsync(boardId, stateWidgetId);
            var root = !string.IsNullOrWhiteSpace(existingJson)
                ? JsonNode.Parse(existingJson!) as JsonObject ?? new JsonObject()
                : new JsonObject();

            foreach (var dateKey in targetDates)
            {
                var existingDay = root[dateKey] as JsonObject;
                var dayNode = new JsonObject();

                if (isClear)
                {
                    dayNode["value"] = string.Empty;
                }
                else
                {
                    dayNode["value"] = JsonValue.Create(valueToWrite!.Value);
                }

                // Preserve existing comments for the day being modified.
                if (existingDay?["comments"] is JsonArray existingComments)
                {
                    dayNode["comments"] = JsonNode.Parse(existingComments.ToJsonString()) as JsonArray ?? new JsonArray();
                }
                else
                {
                    dayNode["comments"] = new JsonArray();
                }

                root[dateKey] = dayNode;
            }

            // CalendarStateRepository stores values as strings, so GetAsync returns "value":"2"
            // for untouched days. The GreenCross component checks values with strict equality
            // (entry.value === 2), which fails for strings — untouched days would render as
            // 'no-data'. Normalize all numeric string values back to JSON numbers before save
            // and broadcast so the live payload matches what components expect.
            NormalizeCalendarStateValues(root);

            await repo.SaveAsync(boardId, stateWidgetId, root.ToJsonString());

            var payload = JsonSerializer.Deserialize<JsonElement>(root.ToJsonString());
            await _hub.NotifyWidgetUpdated(boardId, stateRepoType, nodeId: stateWidgetId, data: payload, widgetId: stateWidgetId);

            var label = isGreenCross ? "safety" : "day";
            var summary = isClear
                ? $"Cleared status for {targetDates.Count} {label}(s)."
                : $"Set {targetDates.Count} {label}(s) to {NormalizeKey(calendarAction.Status)}.";
            return new ActionResult(true, summary);
        }

        private static bool IsUseApiTrue(Dictionary<string, object?> inputs)
        {
            if (!inputs.TryGetValue("useApi", out var raw) || raw == null)
                return false;

            if (raw is bool b) return b;

            var text = ParseInputString(raw);
            return bool.TryParse(text, out var parsed) && parsed;
        }

        private static double ReadNumericInput(Dictionary<string, object?> inputs, string key, double fallback)
        {
            if (!inputs.TryGetValue(key, out var raw) || raw == null)
                return fallback;

            if (raw is double d) return d;
            if (raw is float f) return f;
            if (raw is int i) return i;
            if (raw is long l) return l;

            var text = ParseInputString(raw);
            if (double.TryParse(text, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var parsed))
                return parsed;

            return fallback;
        }

        private static void NormalizeCalendarStateValues(JsonObject root)
        {
            foreach (var (_, dayNodeRaw) in root.ToList())
            {
                if (dayNodeRaw is not JsonObject day) continue;

                var valueNode = day["value"];
                if (valueNode is not JsonValue v) continue;

                if (!v.TryGetValue<string>(out var asString)) continue;

                if (string.IsNullOrEmpty(asString))
                {
                    day["value"] = string.Empty;
                    continue;
                }

                if (double.TryParse(asString,
                    System.Globalization.NumberStyles.Float,
                    System.Globalization.CultureInfo.InvariantCulture,
                    out var asNumber))
                {
                    day["value"] = JsonValue.Create(asNumber);
                }
            }
        }

        private static bool TryParseDateKey(string? raw, out string dateKey)
        {
            dateKey = string.Empty;
            if (string.IsNullOrWhiteSpace(raw))
                return false;

            var trimmed = raw.Trim();
            if (string.Equals(trimmed, "today", StringComparison.OrdinalIgnoreCase))
            {
                dateKey = DateTime.UtcNow.ToString("yyyy-MM-dd");
                return true;
            }

            if (string.Equals(trimmed, "yesterday", StringComparison.OrdinalIgnoreCase))
            {
                dateKey = DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-dd");
                return true;
            }

            if (DateTime.TryParseExact(trimmed, "yyyy-MM-dd",
                System.Globalization.CultureInfo.InvariantCulture,
                System.Globalization.DateTimeStyles.None, out var exact))
            {
                dateKey = exact.ToString("yyyy-MM-dd");
                return true;
            }

            if (DateTime.TryParse(trimmed,
                System.Globalization.CultureInfo.InvariantCulture,
                System.Globalization.DateTimeStyles.None, out var loose))
            {
                dateKey = loose.ToString("yyyy-MM-dd");
                return true;
            }

            return false;
        }

        // ─── Attendance Action Helpers ────────────────────────────────

        private static bool TryParseAttendanceAction(
            Dictionary<string, object>? inputs,
            out AttendanceActionPayload? attendanceAction)
        {
            attendanceAction = null;
            if (inputs == null
                || !inputs.TryGetValue("attendanceAction", out var rawAction)
                || rawAction == null)
            {
                return false;
            }

            try
            {
                attendanceAction = JsonSerializer.Deserialize<AttendanceActionPayload>(
                    JsonSerializer.Serialize(rawAction),
                    TodoJsonOptions);
                return attendanceAction != null
                    && !string.IsNullOrWhiteSpace(attendanceAction.Person);
            }
            catch
            {
                return false;
            }
        }

        private async Task<ActionResult> ApplyAttendanceActionAsync(
            Layout layout,
            Widget widget,
            Dictionary<string, object?> mergedInputs,
            AttendanceActionPayload action)
        {
            if (string.IsNullOrWhiteSpace(action.Person))
                return new ActionResult(false, "attendanceAction requires a person name.");

            string? frontendWidgetId = null;
            if (mergedInputs.TryGetValue("widgetId", out var widgetIdValue))
                frontendWidgetId = ParseInputString(widgetIdValue);

            if (string.IsNullOrWhiteSpace(frontendWidgetId))
                return new ActionResult(false, "Attendance widget is missing a widgetId — cannot locate its state.");

            var repo = _widgetStateRegistry.Get("three-week-attendance");
            if (repo == null)
                return new ActionResult(false, "Attendance state repository is not registered.");

            var boardId = layout.Id.ToString();
            var existingJson = await repo.GetAsync(boardId, frontendWidgetId);
            if (string.IsNullOrWhiteSpace(existingJson))
                return new ActionResult(false, "Attendance widget has no data yet — open it once so the schedule is initialized, then retry.");

            var root = JsonNode.Parse(existingJson!) as JsonObject;
            if (root?["people"] is not JsonArray peopleArray || peopleArray.Count == 0)
                return new ActionResult(false, "Attendance widget has no people configured.");

            if (!TryResolveAttendancePerson(peopleArray, action.Person!, out var personNode, out var resolvedName, out var resolveError))
                return new ActionResult(false, resolveError);

            var normalizedOperation = NormalizeKey(action.Operation);
            var isClear = normalizedOperation is "clearattendance" or "clear";

            string targetStatus;
            if (isClear)
            {
                targetStatus = "present";
            }
            else
            {
                targetStatus = NormalizeKey(action.Status) switch
                {
                    "present" => "present",
                    "absent" => "absent",
                    "late" => "late",
                    "holiday" or "vacation" or "leave" or "onleave" => "holiday",
                    _ => string.Empty
                };

                if (string.IsNullOrEmpty(targetStatus))
                    return new ActionResult(false, "attendanceAction status must be one of: present, absent, late, holiday.");
            }

            if (personNode!["days"] is not JsonArray daysArray)
                return new ActionResult(false, $"Person '{resolvedName}' has no day cells to update.");

            var targetIsoDates = new HashSet<string>(StringComparer.Ordinal);
            var targetDayNumbers = new HashSet<int>();

            if (!string.IsNullOrWhiteSpace(action.Date) && TryParseDateKey(action.Date, out var singleDate))
                targetIsoDates.Add(singleDate);

            if (action.Dates != null)
            {
                foreach (var candidate in action.Dates)
                {
                    if (TryParseDateKey(candidate, out var parsed))
                        targetIsoDates.Add(parsed);
                }
            }

            if (action.DateRange != null
                && TryParseDateKey(action.DateRange.From, out var rangeFrom)
                && TryParseDateKey(action.DateRange.To, out var rangeTo))
            {
                var from = DateTime.ParseExact(rangeFrom, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
                var to = DateTime.ParseExact(rangeTo, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
                if (to < from) (from, to) = (to, from);
                // Cap the range to prevent a stuck loop on huge ranges.
                var cursor = from;
                for (var i = 0; i < 93 && cursor <= to; i++, cursor = cursor.AddDays(1))
                    targetIsoDates.Add(cursor.ToString("yyyy-MM-dd"));
            }

            if (action.Day.HasValue) targetDayNumbers.Add(action.Day.Value);
            if (action.Days != null)
                foreach (var d in action.Days) targetDayNumbers.Add(d);
            if (action.DayRange?.From is int rangeFromDay && action.DayRange.To is int rangeToDay)
            {
                var lo = Math.Min(rangeFromDay, rangeToDay);
                var hi = Math.Max(rangeFromDay, rangeToDay);
                for (var d = lo; d <= hi; d++) targetDayNumbers.Add(d);
            }

            if (targetIsoDates.Count == 0 && targetDayNumbers.Count == 0)
                return new ActionResult(false, "attendanceAction requires at least one date, dates, dateRange, day, days, or dayRange.");

            int updated = 0;
            int skippedWeekend = 0;
            foreach (var dayNode in daysArray.OfType<JsonObject>())
            {
                var rawDate = dayNode["date"]?.ToString();
                if (string.IsNullOrWhiteSpace(rawDate)) continue;
                if (!DateTime.TryParse(rawDate, out var cellDate)) continue;

                var cellIso = cellDate.ToString("yyyy-MM-dd");
                var cellDayOfMonth = cellDate.Day;

                var matches = targetIsoDates.Contains(cellIso)
                              || targetDayNumbers.Contains(cellDayOfMonth);
                if (!matches) continue;

                var currentStatus = dayNode["status"]?.GetValue<string>();
                if (string.Equals(currentStatus, "weekend", StringComparison.OrdinalIgnoreCase))
                {
                    skippedWeekend++;
                    continue;
                }

                dayNode["status"] = targetStatus;
                updated++;
            }

            if (updated == 0)
                return new ActionResult(false, $"No matching days found in the current 3-week window for '{resolvedName}'.");

            await repo.SaveAsync(boardId, frontendWidgetId, root!.ToJsonString());

            var payload = JsonSerializer.Deserialize<JsonElement>(root.ToJsonString());
            await _hub.NotifyWidgetUpdated(boardId, "three-week-attendance", nodeId: frontendWidgetId, data: payload, widgetId: frontendWidgetId);

            var suffix = skippedWeekend > 0 ? $" (skipped {skippedWeekend} weekend day(s))" : string.Empty;
            return new ActionResult(true, $"Set {resolvedName} to {targetStatus} for {updated} day(s){suffix}.");
        }

        private static bool TryResolveAttendancePerson(
            JsonArray peopleArray,
            string requestedName,
            out JsonObject? personNode,
            out string resolvedName,
            out string failureReason)
        {
            personNode = null;
            resolvedName = string.Empty;
            failureReason = string.Empty;

            var target = requestedName.Trim();
            if (string.IsNullOrWhiteSpace(target))
            {
                failureReason = "Person name is empty.";
                return false;
            }

            var people = peopleArray.OfType<JsonObject>()
                .Select(p => (Node: p, Name: p["name"]?.GetValue<string>()?.Trim() ?? string.Empty))
                .Where(p => !string.IsNullOrEmpty(p.Name))
                .ToList();

            // 1. Exact match (case-insensitive).
            var exact = people.FirstOrDefault(p => string.Equals(p.Name, target, StringComparison.OrdinalIgnoreCase));
            if (exact.Node != null) { personNode = exact.Node; resolvedName = exact.Name; return true; }

            var targetParts = target.Split(new[] { ' ', '.', ',' }, StringSplitOptions.RemoveEmptyEntries);

            // 2. First-initial + last-name (e.g., "F. Cenusa", "F Cenusa").
            if (targetParts.Length >= 2 && targetParts[0].Length >= 1)
            {
                var tFirstInitial = char.ToLowerInvariant(targetParts[0][0]);
                var tLast = targetParts[^1].ToLowerInvariant();
                var byInitialLast = people.Where(p =>
                {
                    var parts = p.Name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                    if (parts.Length < 2) return false;
                    return parts[^1].Equals(tLast, StringComparison.OrdinalIgnoreCase)
                           && parts[0].Length >= 1
                           && char.ToLowerInvariant(parts[0][0]) == tFirstInitial;
                }).ToList();
                if (byInitialLast.Count == 1) { personNode = byInitialLast[0].Node; resolvedName = byInitialLast[0].Name; return true; }
                if (byInitialLast.Count > 1)
                {
                    failureReason = $"Ambiguous name '{requestedName}' — matches: {string.Join(", ", byInitialLast.Select(p => p.Name))}. Include the full last name.";
                    return false;
                }
            }

            // 3. Single-word input: try first-name-if-unique, then last-name-if-unique.
            if (targetParts.Length == 1)
            {
                var token = targetParts[0];
                var byFirst = people.Where(p =>
                {
                    var parts = p.Name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                    return parts.Length > 0 && parts[0].Equals(token, StringComparison.OrdinalIgnoreCase);
                }).ToList();
                if (byFirst.Count == 1) { personNode = byFirst[0].Node; resolvedName = byFirst[0].Name; return true; }
                if (byFirst.Count > 1)
                {
                    failureReason = $"Multiple people share the first name '{token}': {string.Join(", ", byFirst.Select(p => p.Name))}. Please include the last name.";
                    return false;
                }

                var byLast = people.Where(p =>
                {
                    var parts = p.Name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                    return parts.Length > 0 && parts[^1].Equals(token, StringComparison.OrdinalIgnoreCase);
                }).ToList();
                if (byLast.Count == 1) { personNode = byLast[0].Node; resolvedName = byLast[0].Name; return true; }
                if (byLast.Count > 1)
                {
                    failureReason = $"Multiple people share the last name '{token}': {string.Join(", ", byLast.Select(p => p.Name))}. Please include the first name.";
                    return false;
                }
            }

            // 4. Full-name partial (contains).
            var partial = people.Where(p => p.Name.Contains(target, StringComparison.OrdinalIgnoreCase)).ToList();
            if (partial.Count == 1) { personNode = partial[0].Node; resolvedName = partial[0].Name; return true; }

            failureReason = $"No person named '{requestedName}' on this attendance widget.";
            return false;
        }

        private static TodoMutationResult ApplyFiveSAction(
            Dictionary<string, object?> mergedInputs,
            FiveSActionPayload fiveSAction)
        {
            var board = DeserializeFiveSBoard(
                mergedInputs.TryGetValue("boardData", out var boardRaw) ? boardRaw : null);

            var normalizedOperation = NormalizeKey(fiveSAction.Operation);
            return normalizedOperation switch
            {
                "createaudit" or "createitem" => CreateFiveSAuditItem(board, mergedInputs, fiveSAction),
                "updateaudit" or "renameaudit" or "edititem" => UpdateFiveSAuditItem(board, mergedInputs, fiveSAction),
                "deleteaudit" or "deleteitem" => DeleteFiveSAuditItem(board, mergedInputs, fiveSAction),
                "create" => CreateFiveSTask(board, mergedInputs, fiveSAction),
                "update" => UpdateFiveSTask(board, mergedInputs, fiveSAction),
                "delete" or "deletetask" => DeleteFiveSTask(board, mergedInputs, fiveSAction),
                "score" or "updatescore" or "setscore" => UpdateFiveSTaskScore(board, mergedInputs, fiveSAction),
                _ => new TodoMutationResult(false, $"Unsupported 5S operation '{fiveSAction.Operation}'.")
            };
        }

        private static TodoMutationResult CreateFiveSAuditItem(
            FiveSBoardState board,
            Dictionary<string, object?> mergedInputs,
            FiveSActionPayload fiveSAction)
        {
            if (string.IsNullOrWhiteSpace(fiveSAction.Area))
                return new TodoMutationResult(false, "5S audit creation requires an area/station name.");

            var auditItemId = $"item-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}";
            var taskDefinitions = new List<TaskDefinitionState>();
            var scores = new Dictionary<string, object>();
            var categoryOrderMap = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);

            foreach (var taskEntry in fiveSAction.Tasks ?? new List<FiveSTaskEntry>())
            {
                if (string.IsNullOrWhiteSpace(taskEntry.Name))
                    continue;

                var category = string.IsNullOrWhiteSpace(taskEntry.Category) ? "sort" : taskEntry.Category;
                categoryOrderMap.TryGetValue(category, out var order);
                categoryOrderMap[category] = order + 1;

                var taskId = $"task-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}-{taskDefinitions.Count}";
                taskDefinitions.Add(new TaskDefinitionState
                {
                    Id = taskId,
                    Name = taskEntry.Name,
                    Category = category,
                    Order = order,
                    Comment = taskEntry.Comment
                });
                scores[taskId] = Math.Clamp(taskEntry.Score, 1, 5);
            }

            board.AuditItems.Add(new AuditItemState
            {
                Id = auditItemId,
                Area = fiveSAction.Area!,
                TaskDefinitions = taskDefinitions,
                Scores = scores,
                Notes = fiveSAction.Notes,
                Date = DateTime.UtcNow.ToString("O")
            });

            mergedInputs["boardData"] = board;
            return new TodoMutationResult(true,
                $"Created 5S audit '{fiveSAction.Area}' with {taskDefinitions.Count} tasks.");
        }

        private static TodoMutationResult CreateFiveSTask(
            FiveSBoardState board,
            Dictionary<string, object?> mergedInputs,
            FiveSActionPayload fiveSAction)
        {
            if (string.IsNullOrWhiteSpace(fiveSAction.Title))
                return new TodoMutationResult(false, "5S task creation requires a title.");

            // Resolve target audit item: by id, by area name, or fall back to the latest
            var targetItem = FindAuditItem(board, fiveSAction);
            if (targetItem == null)
            {
                // Create a default audit item when none exists
                targetItem = new AuditItemState
                {
                    Id = $"item-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
                    Area = string.IsNullOrWhiteSpace(fiveSAction.Area) ? "General" : fiveSAction.Area,
                    TaskDefinitions = new List<TaskDefinitionState>(),
                    Scores = new Dictionary<string, object>(),
                    Date = DateTime.UtcNow.ToString("O")
                };
                board.AuditItems.Add(targetItem);
            }

            // Check for duplicates within this audit item
            var normalizedTitle = NormalizeKey(fiveSAction.Title);
            var duplicate = targetItem.TaskDefinitions.FirstOrDefault(t =>
                NormalizeKey(t.Name) == normalizedTitle);
            if (duplicate != null)
                return new TodoMutationResult(true, $"5S task '{duplicate.Name}' already exists.");

            var category = string.IsNullOrWhiteSpace(fiveSAction.Category) ? "sort" : fiveSAction.Category;
            var tasksInCategory = targetItem.TaskDefinitions.Count(t =>
                string.Equals(t.Category, category, StringComparison.OrdinalIgnoreCase));

            var newTask = new TaskDefinitionState
            {
                Id = $"task-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
                Name = fiveSAction.Title!,
                Category = category,
                Order = tasksInCategory,
                Comment = fiveSAction.Comment
            };

            targetItem.TaskDefinitions.Add(newTask);
            targetItem.Scores[newTask.Id] = 3; // default score

            mergedInputs["boardData"] = board;
            return new TodoMutationResult(true, $"Created 5S task '{newTask.Name}' in category '{category}'.");
        }

        private static TodoMutationResult UpdateFiveSTask(
            FiveSBoardState board,
            Dictionary<string, object?> mergedInputs,
            FiveSActionPayload fiveSAction)
        {
            var located = FindFiveSTask(board, fiveSAction);
            if (located == null)
                return new TodoMutationResult(false, "Could not find the 5S task to update.");

            var (item, task) = located.Value;

            if (!string.IsNullOrWhiteSpace(fiveSAction.Title))
                task.Name = fiveSAction.Title!;

            if (fiveSAction.Comment != null)
                task.Comment = fiveSAction.Comment;

            if (!string.IsNullOrWhiteSpace(fiveSAction.Category))
                task.Category = fiveSAction.Category;

            if (fiveSAction.Score.HasValue)
                item.Scores[task.Id] = Math.Clamp(fiveSAction.Score.Value, 1, 5);

            mergedInputs["boardData"] = board;
            return new TodoMutationResult(true, $"Updated 5S task '{task.Name}'.");
        }

        private static TodoMutationResult UpdateFiveSAuditItem(
            FiveSBoardState board,
            Dictionary<string, object?> mergedInputs,
            FiveSActionPayload fiveSAction)
        {
            var target = FindAuditItemStrict(board, fiveSAction);
            if (target == null)
                return new TodoMutationResult(false, "Could not find the 5S audit to update.");

            var previousArea = target.Area;

            // NewArea takes priority; fall back to Title for renames
            var renameTo = !string.IsNullOrWhiteSpace(fiveSAction.NewArea)
                ? fiveSAction.NewArea
                : fiveSAction.Title;

            if (!string.IsNullOrWhiteSpace(renameTo))
                target.Area = renameTo!;

            if (fiveSAction.Notes != null)
                target.Notes = fiveSAction.Notes;

            mergedInputs["boardData"] = board;
            return new TodoMutationResult(true,
                target.Area != previousArea
                    ? $"Renamed 5S audit '{previousArea}' to '{target.Area}'."
                    : $"Updated 5S audit '{target.Area}'.");
        }

        private static TodoMutationResult DeleteFiveSAuditItem(
            FiveSBoardState board,
            Dictionary<string, object?> mergedInputs,
            FiveSActionPayload fiveSAction)
        {
            var target = FindAuditItemStrict(board, fiveSAction);
            if (target == null)
                return new TodoMutationResult(false, "Could not find the 5S audit to delete.");

            var area = target.Area;
            board.AuditItems.Remove(target);

            mergedInputs["boardData"] = board;
            return new TodoMutationResult(true, $"Deleted 5S audit '{area}'.");
        }

        private static TodoMutationResult DeleteFiveSTask(
            FiveSBoardState board,
            Dictionary<string, object?> mergedInputs,
            FiveSActionPayload fiveSAction)
        {
            var located = FindFiveSTask(board, fiveSAction);
            if (located == null)
                return new TodoMutationResult(false, "Could not find the 5S task to delete.");

            var (item, task) = located.Value;
            item.TaskDefinitions.Remove(task);
            item.Scores.Remove(task.Id);

            mergedInputs["boardData"] = board;
            return new TodoMutationResult(true, $"Deleted 5S task '{task.Name}'.");
        }

        private static TodoMutationResult UpdateFiveSTaskScore(
            FiveSBoardState board,
            Dictionary<string, object?> mergedInputs,
            FiveSActionPayload fiveSAction)
        {
            if (!fiveSAction.Score.HasValue)
                return new TodoMutationResult(false, "5S score update requires a 'score' value (1-5).");

            var located = FindFiveSTask(board, fiveSAction);
            if (located == null)
                return new TodoMutationResult(false, "Could not find the 5S task to score.");

            var (item, task) = located.Value;
            var clamped = Math.Clamp(fiveSAction.Score.Value, 1, 5);
            item.Scores[task.Id] = clamped;

            mergedInputs["boardData"] = board;
            return new TodoMutationResult(true, $"Set 5S task '{task.Name}' score to {clamped}.");
        }

        private static AuditItemState? FindAuditItemStrict(FiveSBoardState board, FiveSActionPayload fiveSAction)
        {
            if (board.AuditItems.Count == 0)
                return null;

            if (!string.IsNullOrWhiteSpace(fiveSAction.AuditItemId))
            {
                var byId = board.AuditItems.FirstOrDefault(item =>
                    string.Equals(item.Id, fiveSAction.AuditItemId, StringComparison.OrdinalIgnoreCase));
                if (byId != null)
                    return byId;
            }

            // For audit-level operations (rename/delete), require an explicit match —
            // fall through silently rather than guessing a fallback target.
            var search = !string.IsNullOrWhiteSpace(fiveSAction.MatchText)
                ? fiveSAction.MatchText
                : fiveSAction.Area;
            if (string.IsNullOrWhiteSpace(search))
                return null;

            var normalized = NormalizeKey(search);
            return board.AuditItems.FirstOrDefault(item =>
                NormalizeKey(item.Area).Contains(normalized, StringComparison.Ordinal));
        }

        private static (AuditItemState Item, TaskDefinitionState Task)? FindFiveSTask(
            FiveSBoardState board,
            FiveSActionPayload fiveSAction)
        {
            foreach (var item in board.AuditItems)
            {
                var task = item.TaskDefinitions.FirstOrDefault(t =>
                    (!string.IsNullOrWhiteSpace(fiveSAction.TaskId)
                        && string.Equals(t.Id, fiveSAction.TaskId, StringComparison.OrdinalIgnoreCase))
                    || (!string.IsNullOrWhiteSpace(fiveSAction.MatchText)
                        && NormalizeKey(t.Name).Contains(NormalizeKey(fiveSAction.MatchText), StringComparison.Ordinal))
                    || (!string.IsNullOrWhiteSpace(fiveSAction.Title)
                        && NormalizeKey(t.Name).Contains(NormalizeKey(fiveSAction.Title), StringComparison.Ordinal)));

                if (task != null)
                    return (item, task);
            }

            return null;
        }

        private static AuditItemState? FindAuditItem(FiveSBoardState board, FiveSActionPayload fiveSAction)
        {
            if (board.AuditItems.Count == 0)
                return null;

            if (!string.IsNullOrWhiteSpace(fiveSAction.AuditItemId))
            {
                var byId = board.AuditItems.FirstOrDefault(item =>
                    string.Equals(item.Id, fiveSAction.AuditItemId, StringComparison.OrdinalIgnoreCase));
                if (byId != null)
                    return byId;
            }

            if (!string.IsNullOrWhiteSpace(fiveSAction.Area))
            {
                var byArea = board.AuditItems.FirstOrDefault(item =>
                    NormalizeKey(item.Area).Contains(NormalizeKey(fiveSAction.Area!), StringComparison.Ordinal));
                if (byArea != null)
                    return byArea;
            }

            // Fall back to latest audit item
            return board.AuditItems[^1];
        }

        private static FiveSBoardState DeserializeFiveSBoard(object? rawBoard)
        {
            if (rawBoard == null)
                return CreateDefaultFiveSBoard();

            try
            {
                var board = JsonSerializer.Deserialize<FiveSBoardState>(
                    JsonSerializer.Serialize(rawBoard),
                    TodoJsonOptions);
                return board ?? CreateDefaultFiveSBoard();
            }
            catch
            {
                return CreateDefaultFiveSBoard();
            }
        }

        private static FiveSBoardState CreateDefaultFiveSBoard() =>
            new()
            {
                Id = string.Empty,
                Name = "5S Audit Board",
                AuditItems = new List<AuditItemState>()
            };

        // ─── 5S Data Models ───────────────────────────────────────────

        private sealed class FiveSActionPayload
        {
            public string? Operation { get; set; }
            public string? AuditItemId { get; set; }
            public string? Area { get; set; }
            public string? NewArea { get; set; }
            public string? MatchText { get; set; }
            public string? TaskId { get; set; }
            public string? Title { get; set; }
            public string? Category { get; set; }
            public string? Comment { get; set; }
            public string? Notes { get; set; }
            public int? Score { get; set; }
            public List<FiveSTaskEntry>? Tasks { get; set; }
        }

        private sealed class FiveSTaskEntry
        {
            [JsonPropertyName("name")]
            public string Name { get; set; } = string.Empty;
            [JsonPropertyName("category")]
            public string Category { get; set; } = "sort";
            [JsonPropertyName("score")]
            public int Score { get; set; } = 3;
            [JsonPropertyName("comment")]
            public string? Comment { get; set; }
        }

        private sealed class FiveSBoardState
        {
            [JsonPropertyName("id")]
            public string Id { get; set; } = string.Empty;
            [JsonPropertyName("name")]
            public string Name { get; set; } = "5S Audit Board";
            [JsonPropertyName("auditItems")]
            public List<AuditItemState> AuditItems { get; set; } = new();
        }

        private sealed class AuditItemState
        {
            [JsonPropertyName("id")]
            public string Id { get; set; } = string.Empty;
            [JsonPropertyName("area")]
            public string Area { get; set; } = string.Empty;
            [JsonPropertyName("taskDefinitions")]
            public List<TaskDefinitionState> TaskDefinitions { get; set; } = new();
            [JsonPropertyName("scores")]
            public Dictionary<string, object> Scores { get; set; } = new();
            [JsonPropertyName("notes")]
            public string? Notes { get; set; }
            [JsonPropertyName("date")]
            public string? Date { get; set; }
        }

        private sealed class TaskDefinitionState
        {
            [JsonPropertyName("id")]
            public string Id { get; set; } = string.Empty;
            [JsonPropertyName("name")]
            public string Name { get; set; } = string.Empty;
            [JsonPropertyName("category")]
            public string Category { get; set; } = "sort";
            [JsonPropertyName("order")]
            public int Order { get; set; }
            [JsonPropertyName("comment")]
            public string? Comment { get; set; }
        }

        // ─── Calendar Action Models ───────────────────────────────────

        private sealed class CalendarActionPayload
        {
            public string? Operation { get; set; }
            public string? Status { get; set; }
            public string? Date { get; set; }
            public List<string>? Dates { get; set; }
            public string? Pillar { get; set; }
        }

        // ─── Attendance Action Models ─────────────────────────────────

        private sealed class AttendanceActionPayload
        {
            public string? Operation { get; set; }
            public string? Person { get; set; }
            public string? Status { get; set; }
            public string? Date { get; set; }
            public List<string>? Dates { get; set; }
            public AttendanceRangePayload<string>? DateRange { get; set; }
            public int? Day { get; set; }
            public List<int>? Days { get; set; }
            public AttendanceRangePayload<int>? DayRange { get; set; }
        }

        private sealed class AttendanceRangePayload<T>
        {
            public T? From { get; set; }
            public T? To { get; set; }
        }

        // ─────────────────────────────────────────────────────────────

        private static AiCommandResponse Error(string message) =>
            new(Message: message,
                Success: false,
                RequiresClarification: false,
                ClarificationQuestion: null,
                Actions: new(),
                UpdatedLayout: null);
    }
}
