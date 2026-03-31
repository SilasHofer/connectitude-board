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
            if (await _context.Facilities.AnyAsync(f => f.Name == facility.Name))
                return Conflict($"Facility with name '{facility.Name}' already exists.");

            // Accept FK-based payloads and ignore nested navigation objects from clients.
            facility.Company = null;

            _context.Facilities.Add(facility);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetByName), new { name = facility.Name }, facility);
        }

        // Oklart om det funkar för vetefan vad för path jag ska köra
        [HttpPut("{id:int}")]
        public async Task<ActionResult<Facility>> Update(int id, Facility facility)
        {
            if (id != facility.Id)
                return BadRequest("ID in URL must match ID in body.");

            Facility? existingFacility = await _context.Facilities.FirstOrDefaultAsync(f => f.Id == id);
            if (existingFacility == null)
                return NotFound();

            existingFacility.Name = facility.Name;
            existingFacility.CompanyId = facility.CompanyId;
            existingFacility.Company = null;

            await _context.SaveChangesAsync();
            return Ok(existingFacility);
        }

        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            Facility? facility = await _context.Facilities.FirstOrDefaultAsync(f => f.Id == id);
            if (facility == null)
                return NotFound();

            _context.Facilities.Remove(facility);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}