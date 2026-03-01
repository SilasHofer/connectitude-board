using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Api.Data;
using Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class OperatorController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public OperatorController(CBoardsContext context)
        {
            _context = context;
        }
        [HttpGet]
        public async Task<ActionResult<IEnumerable<Operator>>> GetAll()
        {
            List<Operator>? operators = await _context.Operators.ToListAsync();
            return Ok(operators);
        }
        [HttpGet("{name}")]
        public async Task<ActionResult<Operator>> GetByName(string name)
        {
            Operator? op = await _context.Operators.FindAsync(name);
            return op == null ? NotFound() : Ok(op);
        }
        [HttpPost]
        public async Task<ActionResult<Operator>> Create(Operator op)
        {
            if (await _context.Operators.AnyAsync(o => o.Name == op.Name))
                return Conflict($"Operator with name '{op.Name}' already exists.");

            _context.Operators.Add(op);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetByName), new { name = op.Name }, op);
        }
        [HttpPut("{name}")]
        public async Task<ActionResult<Operator>> Update(string name, Operator op)
        {
            if (name != op.Name)
                return BadRequest("Name in URL must match name in body.");

            Operator? existingOp = await _context.Operators.FindAsync(name);
            if (existingOp == null)
                return NotFound();

            existingOp.CurrentTaskName = op.CurrentTaskName;
            existingOp.CurrentTask = op.CurrentTask;

            await _context.SaveChangesAsync();
            return Ok(existingOp);
        }
        [HttpDelete("{name}")]
        public async Task<ActionResult> Delete(string name)
        {
            Operator? op = await _context.Operators.FindAsync(name);
            if (op == null)
                return NotFound();

            _context.Operators.Remove(op);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}
