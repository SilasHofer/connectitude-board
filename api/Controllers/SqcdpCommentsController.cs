using System.Text.Json;
using Api.Data;
using Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class SqcdpCommentsController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public SqcdpCommentsController(CBoardsContext context)
        {
            _context = context;
        }

        /// <summary>
        /// Gets any stored comments for the given SQCDP widget type.
        /// </summary>
        [HttpGet("{widgetType}")]
        public async Task<ActionResult<List<CommentTaskDto>>> Get(string widgetType)
        {
            var widget = await GetWidgetEntityAsync(widgetType);
            if (widget == null)
                return NotFound();

            if (string.IsNullOrWhiteSpace(widget.Comments))
                return Ok(new List<CommentTaskDto>());

            try
            {
                var tasks = JsonSerializer.Deserialize<List<CommentTaskDto>>(widget.Comments);
                return Ok(tasks ?? new List<CommentTaskDto>());
            }
            catch (JsonException)
            {
                return Ok(new List<CommentTaskDto>());
            }
        }

        /// <summary>
        /// Saves the comment list for the given SQCDP widget type.
        /// </summary>
        [HttpPut("{widgetType}")]
        public async Task<ActionResult> Put(string widgetType, [FromBody] List<CommentTaskDto> tasks)
        {
            var widget = await GetWidgetEntityAsync(widgetType, createIfMissing: true);
            if (widget == null)
                return NotFound();

            widget.Comments = JsonSerializer.Serialize(tasks ?? new List<CommentTaskDto>());
            await _context.SaveChangesAsync();

            return NoContent();
        }

        private async Task<ISqcdpWidget?> GetWidgetEntityAsync(string widgetType, bool createIfMissing = false)
        {
            var normalizedType = (widgetType ?? string.Empty).Trim().ToLowerInvariant();

            // use Default Company for now
            var defaultCompanyName = "Default Company";
            var company = await _context.Companies
                .FirstOrDefaultAsync(c => c.Name == defaultCompanyName);

            if (company == null)
            {
                if (!createIfMissing)
                    return null;

                company = new Company { Name = defaultCompanyName };
                _context.Companies.Add(company);
                await _context.SaveChangesAsync();
            }

            switch (normalizedType)
            {
                case "quality":
                    return await GetOrCreateWidgetAsync(_context.WidgetQualities, company.Id, createIfMissing);
                case "cost":
                    return await GetOrCreateWidgetAsync(_context.WidgetCosts, company.Id, createIfMissing);
                case "delivery":
                    return await GetOrCreateWidgetAsync(_context.WidgetDeliveries, company.Id, createIfMissing);
                case "people":
                    return await GetOrCreateWidgetAsync(_context.WidgetPeoples, company.Id, createIfMissing);
                case "greencross":
                case "green-cross":
                case "green_cross":
                    return await GetOrCreateWidgetAsync(_context.WidgetGreenCrosses, company.Id, createIfMissing);
                default:
                    return null;
            }
        }

        private static async Task<T?> GetOrCreateWidgetAsync<T>(DbSet<T> dbSet, int companyId, bool createIfMissing)
            where T : class, ISqcdpWidget, new()
        {
            var existing = await dbSet.FirstOrDefaultAsync(w => w.CompanyId == companyId);
            if (existing != null)
                return existing;

            if (!createIfMissing)
                return null;

            var newWidget = new T { CompanyId = companyId, Exists = true };
            dbSet.Add(newWidget);
            return newWidget;
        }

        public class CommentTaskDto
        {
            public string Id { get; set; } = string.Empty;
            public string Title { get; set; } = string.Empty;
            public string Description { get; set; } = string.Empty;
            public string DayKey { get; set; } = string.Empty;
            public int Order { get; set; }
            public DateTime CreatedAt { get; set; }
        }
    }
}
