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
    public class CompanyController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public CompanyController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<Company>>> GetAll()
        {
            // Eagerly load Facilities navigation property
            List<Company> companies = await _context.Companies
                .Include(c => c.Facilities)
                .ToListAsync();
            return Ok(companies);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<Company>> GetById(int id)
        {
            // Eagerly load Facilities navigation property
            Company? company = await _context.Companies
                .Include(c => c.Facilities)
                .FirstOrDefaultAsync(c => c.Id == id);
            return company == null ? NotFound() : Ok(company);
        }

        [HttpGet("by-name/{name}")]
        public async Task<ActionResult<Company>> GetByName(string name)
        {
            Company? company = await _context.Companies.FirstOrDefaultAsync(c => c.Name == name);
            return company == null ? NotFound() : Ok(company);
        }

        [HttpPost]
        public async Task<ActionResult<Company>> Create(Company company)
        {
            if (await _context.Companies.AnyAsync(c => c.Name == company.Name))
                return Conflict($"Company with name '{company.Name}' already exists.");

            _context.Companies.Add(company);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = company.Id }, company);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<Company>> Update(int id, Company company)
        {
            if (id != company.Id)
                return BadRequest("Id in URL must match id in body.");

            Company? existingCompany = await _context.Companies.FindAsync(id);
            if (existingCompany == null)
                return NotFound();

            if (await _context.Companies.AnyAsync(c => c.Id != id && c.Name == company.Name))
                return Conflict($"Company with name '{company.Name}' already exists.");

            existingCompany.Name = company.Name;

            await _context.SaveChangesAsync();
            return Ok(existingCompany);
        }

        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            Company? company = await _context.Companies.FindAsync(id);
            if (company == null)
                return NotFound();

            _context.Companies.Remove(company);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}
