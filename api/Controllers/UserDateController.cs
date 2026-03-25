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
    public class UserDateController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public UserDateController(CBoardsContext context)
        {
            _context = context;
        }
        [HttpGet]
        public async Task<ActionResult<IEnumerable<UserDate>>> GetAll()
        {
            List<UserDate>? userDates = await _context.UserDates
                .AsNoTracking()
                .ToListAsync();
            return Ok(userDates);
        }
        [HttpGet("{id:int}")]
        public async Task<ActionResult<UserDate>> GetById(int id)
        {
            UserDate? userDate = await _context.UserDates.FindAsync(id);
            return userDate == null ? NotFound() : Ok(userDate);
        }
        [HttpPost]
        public async Task<ActionResult<UserDate>> Create(UserDate userDate)
        {
            _context.UserDates.Add(userDate);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = userDate.Id }, userDate);
        }
        [HttpPut("{id:int}")]
        public async Task<ActionResult<UserDate>> Update(int id, UserDate userDate)
        {
            if (id != userDate.Id)
                return BadRequest("Id in URL must match id in body.");

            UserDate? existingUserDate = await _context.UserDates.FindAsync(id);
            if (existingUserDate == null)
                return NotFound();

            existingUserDate.UserId = userDate.UserId;
            existingUserDate.StandupId = userDate.StandupId;
            existingUserDate.IsPresent = userDate.IsPresent;

            await _context.SaveChangesAsync();
            return Ok(existingUserDate);
        }
        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            UserDate? userDate = await _context.UserDates.FindAsync(id);
            if (userDate == null)
                return NotFound();

            _context.UserDates.Remove(userDate);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}
