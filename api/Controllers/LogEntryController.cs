using System.Collections.Generic;
using System.Threading.Tasks;
using Api.Data;
using Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class LogEntryController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public LogEntryController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<LogEntry>>> GetAll()
        {
            List<LogEntry> logEntries = await _context.LogEntries.ToListAsync();
            return Ok(logEntries);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<LogEntry>> GetById(int id)
        {
            LogEntry? logEntry = await _context.LogEntries.FindAsync(id);
            return logEntry == null ? NotFound() : Ok(logEntry);
        }

        [HttpPost]
        public async Task<ActionResult<LogEntry>> Create(LogEntry logEntry)
        {
            _context.LogEntries.Add(logEntry);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = logEntry.Id }, logEntry);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<LogEntry>> Update(int id, LogEntry logEntry)
        {
            if (id != logEntry.Id)
                return BadRequest("Id in URL must match id in body.");

            LogEntry? existingLogEntry = await _context.LogEntries.FindAsync(id);
            if (existingLogEntry == null)
                return NotFound();

            _context.Entry(existingLogEntry).CurrentValues.SetValues(logEntry);

            await _context.SaveChangesAsync();
            return Ok(existingLogEntry);
        }

        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            LogEntry? logEntry = await _context.LogEntries.FindAsync(id);
            if (logEntry == null)
                return NotFound();

            _context.LogEntries.Remove(logEntry);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}