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
    public class FacilityController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public FacilityController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<Facility>>> GetAll()
        {
            List<Facility> facilities = await _context.Facilities
                .Include(f => f.Rooms)
                .ToListAsync();
            return Ok(facilities);
        }

        [HttpGet("id/{id:int}")]
        public async Task<ActionResult<Facility>> GetById(int id)
        {
            Facility? facility = await _context.Facilities
                .Include(f => f.Rooms)
                .FirstOrDefaultAsync(f => f.Id == id);
            return facility == null ? NotFound() : Ok(facility);
        }

        [HttpGet("{name}")]
        public async Task<ActionResult<Facility>> GetByName(string name)
        {
            Facility? facility = await _context.Facilities
                .Include(f => f.Rooms)
                .FirstOrDefaultAsync(f => f.Name == name);
            return facility == null ? NotFound() : Ok(facility);
        }

        [HttpPost]
        public async Task<ActionResult<Facility>> Create(Facility facility)
        {
            // Check for name conflict within the same company
            bool exists = await _context.Facilities
                .AnyAsync(f => f.Name == facility.Name && f.CompanyId == facility.CompanyId);
            if (exists)
                return Conflict($"Facility with name '{facility.Name}' already exists in this company.");

            facility.Company = null;
            _context.Facilities.Add(facility);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = facility.Id }, facility);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<Facility>> Update(int id, Facility facility)
        {
            var existing = await _context.Facilities.FirstOrDefaultAsync(f => f.Id == id);
            if (existing == null)
                return NotFound();

            if (!string.IsNullOrWhiteSpace(facility.Name))
            {
                bool conflict = await _context.Facilities
                    .AnyAsync(f => f.Id != id && f.Name == facility.Name && f.CompanyId == facility.CompanyId);
                if (conflict)
                    return Conflict($"Facility with name '{facility.Name}' already exists in this company.");

                existing.Name = facility.Name;
            }

            existing.CompanyId = facility.CompanyId;
            existing.Company = null;

            await _context.SaveChangesAsync();
            return Ok(existing);
        }

        [HttpDelete("{name}")]
        public async Task<ActionResult> Delete(string name)
        {
            Facility? facility = await _context.Facilities.FirstOrDefaultAsync(f => f.Name == name);
            if (facility == null)
                return NotFound();

            _context.Facilities.Remove(facility);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}