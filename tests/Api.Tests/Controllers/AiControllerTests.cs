using System.Text;
using Api.Services.AI.Abstractions;
using Api.Services.AI.Models;
using api.Controllers;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

public class AiControllerTests
{
    [Fact]
    public async Task Interpret_ReturnsBadRequest_WhenRequestIsNull()
    {
        var controller = CreateController();

        var result = await controller.Interpret(null!, CancellationToken.None);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal("Request body is required.", badRequest.Value);
    }

    [Fact]
    public async Task Interpret_ReturnsBadRequest_WhenLayoutNameMissing()
    {
        var controller = CreateController();

        var request = new AiCommand("", "add a widget", null);
        var result = await controller.Interpret(request, CancellationToken.None);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal("layoutName is required.", badRequest.Value);
    }

    [Fact]
    public async Task Interpret_ReturnsOk_WhenCommandIsValid()
    {
        var response = new AiCommandResponse(
            Message: "ok",
            Success: true,
            RequiresClarification: false,
            ClarificationQuestion: null,
            Actions: new(),
            UpdatedLayout: null);

        var controller = CreateController(orchestrator: new FakeOrchestrator(response));

        var request = new AiCommand("Main", "add todo widget", null);
        var result = await controller.Interpret(request, CancellationToken.None);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var payload = Assert.IsType<AiCommandResponse>(ok.Value);
        Assert.True(payload.Success);
        Assert.Equal("ok", payload.Message);
    }

    [Fact]
    public async Task Transcribe_ReturnsBadRequest_WhenAudioMissing()
    {
        var controller = CreateController();

        var result = await controller.Transcribe(null!, CancellationToken.None);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal("No audio file provided.", badRequest.Value);
    }

    [Fact]
    public async Task Transcribe_ReturnsText_WhenAudioProvided()
    {
        var controller = CreateController(stt: new FakeSttProvider("transcribed"));

        using var stream = new MemoryStream(Encoding.UTF8.GetBytes("audio"));
        IFormFile formFile = new FormFile(stream, 0, stream.Length, "audio", "clip.wav");

        var result = await controller.Transcribe(formFile, CancellationToken.None);

        var ok = Assert.IsType<OkObjectResult>(result);
        var text = ok.Value!.GetType().GetProperty("text")!.GetValue(ok.Value)?.ToString();
        Assert.Equal("transcribed", text);
    }

    [Fact]
    public void GetCatalog_ReturnsEntries()
    {
        var entry = new WidgetCatalogEntry(
            Type: "todo",
            Label: "Todo",
            DefaultWidth: 10,
            DefaultHeight: 5,
            RequiredInputs: new(),
            OptionalInputs: new(),
            Description: "todo",
            Aliases: new() { "task" });

        var controller = CreateController(catalog: new FakeCatalog(new[] { entry }));

        var result = controller.GetCatalog();

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var payload = Assert.IsAssignableFrom<IReadOnlyList<WidgetCatalogEntry>>(ok.Value);
        Assert.Single(payload);
        Assert.Equal("todo", payload[0].Type);
    }

    private static AiController CreateController(
        IAiWidgetOrchestrator? orchestrator = null,
        IWidgetCatalog? catalog = null,
        ISttProvider? stt = null)
    {
        orchestrator ??= new FakeOrchestrator(new AiCommandResponse("ok", true, false, null, new(), null));
        catalog ??= new FakeCatalog(Array.Empty<WidgetCatalogEntry>());
        stt ??= new FakeSttProvider("text");
        return new AiController(orchestrator, catalog, stt);
    }

    private sealed class FakeOrchestrator : IAiWidgetOrchestrator
    {
        private readonly AiCommandResponse _response;

        public FakeOrchestrator(AiCommandResponse response) => _response = response;

        public Task<AiCommandResponse> InterpretAndApplyAsync(AiCommand request, CancellationToken ct = default)
            => Task.FromResult(_response);
    }

    private sealed class FakeSttProvider : ISttProvider
    {
        private readonly string _text;

        public FakeSttProvider(string text) => _text = text;

        public bool IsReady => true;

        public Task<string> TranscribeAsync(Stream audioStream, CancellationToken ct = default)
            => Task.FromResult(_text);
    }

    private sealed class FakeCatalog : IWidgetCatalog
    {
        private readonly IReadOnlyList<WidgetCatalogEntry> _entries;

        public FakeCatalog(IReadOnlyList<WidgetCatalogEntry> entries) => _entries = entries;

        public IReadOnlyList<WidgetCatalogEntry> GetAll() => _entries;

        public WidgetCatalogEntry? Get(string type)
            => _entries.FirstOrDefault(entry => string.Equals(entry.Type, type, StringComparison.OrdinalIgnoreCase));

        public bool Exists(string type) => Get(type) != null;

        public WidgetCatalogEntry? ResolveByNameOrAlias(string nameOrAlias)
            => _entries.FirstOrDefault(entry =>
                string.Equals(entry.Label, nameOrAlias, StringComparison.OrdinalIgnoreCase)
                || entry.Aliases.Any(alias => string.Equals(alias, nameOrAlias, StringComparison.OrdinalIgnoreCase)));
    }
}
