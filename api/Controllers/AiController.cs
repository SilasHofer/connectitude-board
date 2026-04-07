using Api.Services.AI.Abstractions;
using Api.Services.AI.Models;
using Microsoft.AspNetCore.Mvc;

namespace api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AiController : ControllerBase
    {
        private readonly IAiWidgetOrchestrator _orchestrator;
        private readonly IWidgetCatalog _catalog;
        private readonly ISttProvider _stt;

        public AiController(
            IAiWidgetOrchestrator orchestrator,
            IWidgetCatalog catalog,
            ISttProvider stt)
        {
            _orchestrator = orchestrator;
            _catalog = catalog;
            _stt = stt;
        }

        [HttpPost("interpret")]
        public async Task<ActionResult<AiCommandResponse>> Interpret(
            [FromBody] AiCommand request,
            CancellationToken ct)
        {
            if (request == null)
                return BadRequest("Request body is required.");

            if (string.IsNullOrWhiteSpace(request.LayoutName))
                return BadRequest("layoutName is required.");

            if (string.IsNullOrWhiteSpace(request.Command))
                return BadRequest("command is required.");

            var result = await _orchestrator.InterpretAndApplyAsync(request, ct);
            return Ok(result);
        }

        [HttpPost("transcribe")]
        [RequestSizeLimit(10 * 1024 * 1024)] // 10 MB max
        public async Task<ActionResult> Transcribe(
            IFormFile audio,
            CancellationToken ct)
        {
            if (audio == null || audio.Length == 0)
                return BadRequest("No audio file provided.");

            using var stream = audio.OpenReadStream();
            var text = await _stt.TranscribeAsync(stream, ct);
            return Ok(new { text });
        }

        [HttpGet("catalog")]
        public ActionResult<IReadOnlyList<WidgetCatalogEntry>> GetCatalog()
        {
            return Ok(_catalog.GetAll());
        }
    }
}
