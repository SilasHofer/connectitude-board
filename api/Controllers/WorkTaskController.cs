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
    public class WorkTaskController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public WorkTaskController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<WorkTask>>> GetAll()
        {
            List<WorkTask> workTasks = await _context.WorkTasks.ToListAsync();
            return Ok(workTasks);
        }

        [HttpGet("{name}")]
        public async Task<ActionResult<WorkTask>> GetByName(string name)
        {
            WorkTask? workTask = await _context.WorkTasks.FirstOrDefaultAsync(t => t.Name == name);
            return workTask == null ? NotFound() : Ok(workTask);
        }

        [HttpPost]
        public async Task<ActionResult<WorkTask>> Create(WorkTask workTask)
        {
            if (await _context.WorkTasks.AnyAsync(t => t.Name == workTask.Name))
                return Conflict($"WorkTask with name '{workTask.Name}' already exists.");

            _context.WorkTasks.Add(workTask);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetByName), new { name = workTask.Name }, workTask);
        }

        [HttpPut("{name}")]
        public async Task<ActionResult<WorkTask>> Update(string name, WorkTask workTask)
        {
            if (name != workTask.Name)
                return BadRequest("Name in URL must match name in body.");

            WorkTask? existingWorkTask = await _context.WorkTasks.FirstOrDefaultAsync(t => t.Name == name);
            if (existingWorkTask == null)
                return NotFound();

            existingWorkTask.Description = workTask.Description;

            await _context.SaveChangesAsync();
            return Ok(existingWorkTask);
        }

        [HttpDelete("{name}")]
        public async Task<ActionResult> Delete(string name)
        {
            WorkTask? workTask = await _context.WorkTasks.FirstOrDefaultAsync(t => t.Name == name);
            if (workTask == null)
                return NotFound();

            _context.WorkTasks.Remove(workTask);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}