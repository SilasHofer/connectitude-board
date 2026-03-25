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
    public class UserController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public UserController(CBoardsContext context)
        {
            _context = context;
        }
        [HttpGet]
        public async Task<ActionResult<IEnumerable<User>>> GetAll()
        {
            List<User>? Users = await _context.Users.ToListAsync();
            return Ok(Users);
        }
        [HttpGet("{name}")]
        public async Task<ActionResult<User>> GetByName(string name)
        {
            User? user = await _context.Users.FirstOrDefaultAsync(user => user.Name == name);
            return user == null ? NotFound() : Ok(user);
        }
        [HttpPost]
        public async Task<ActionResult<User>> Create(User user)
        {
            if (await _context.Users.AnyAsync(o => o.Name == user.Name))
                return Conflict($"User with name '{user.Name}' already exists.");

            _context.Users.Add(user);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetByName), new { name = user.Name }, user);
        }
        [HttpPut("{name}")]
        public async Task<ActionResult<User>> Update(string name, User user)
        {
            if (name != user.Name)
                return BadRequest("Name in URL must match name in body.");

            User? existingUser = await _context.Users.FirstOrDefaultAsync(existingUser => existingUser.Name == name);
            if (existingUser == null)
                return NotFound();

            existingUser.Name = user.Name;

            await _context.SaveChangesAsync();
            return Ok(existingUser);
        }
        [HttpDelete("{name}")]
        public async Task<ActionResult> Delete(string name)
        {
            User? user = await _context.Users.FirstOrDefaultAsync(user => user.Name == name);
            if (user == null)
                return NotFound();

            _context.Users.Remove(user);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}
