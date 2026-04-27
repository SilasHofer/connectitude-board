using System.Text.Json;
using Api.Extensions;
using Api.Hubs;
using Api.Repositories;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;

namespace Api.Controllers;

[ApiController]
[Route("api/widget-state")]
public class WidgetStateController : ControllerBase
{
    private readonly IWidgetStateRepositoryRegistry _registry;
    private readonly IHubContext<RemoteControlHub> _hub;

    public WidgetStateController(IWidgetStateRepositoryRegistry registry, IHubContext<RemoteControlHub> hub)
    {
        _registry = registry;
        _hub = hub;
    }

    [HttpGet("{widgetType}/{boardId}/{widgetId}")]
    public async Task<IActionResult> Get(string widgetType, string boardId, string widgetId)
    {
        var repo = _registry.Get(widgetType);
        if (repo == null) return BadRequest($"Unknown widget type '{widgetType}'.");

        var json = await repo.GetAsync(boardId, widgetId);
        if (json == null) return Ok(new { });

        return Ok(JsonSerializer.Deserialize<JsonElement>(json));
    }

    [HttpPut("{widgetType}/{boardId}/{widgetId}")]
    public async Task<IActionResult> Put(string widgetType, string boardId, string widgetId, [FromBody] JsonElement body)
    {
        var repo = _registry.Get(widgetType);
        if (repo == null) return BadRequest($"Unknown widget type '{widgetType}'.");

        await repo.SaveAsync(boardId, widgetId, body.GetRawText());
        await _hub.NotifyWidgetUpdated(boardId, widgetType, nodeId: widgetId, data: body, widgetId: widgetId);

        return Ok(body);
    }

    [HttpDelete("{widgetType}/{boardId}/{widgetId}")]
    public async Task<IActionResult> Delete(string widgetType, string boardId, string widgetId)
    {
        var repo = _registry.Get(widgetType);
        if (repo == null) return BadRequest($"Unknown widget type '{widgetType}'.");

        await repo.DeleteAsync(boardId, widgetId);
        return NoContent();
    }
}
