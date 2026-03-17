using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace api.Controllers
{
    [ApiController]
    [Route("api/navigation-tree")]
    public class NavigationController : ControllerBase
    {
        public sealed class LayoutNodeDto
        {
            public string Id { get; set; } = string.Empty;
            public string Name { get; set; } = string.Empty;
        }

        public sealed class BoardNodeDto
        {
            public string Id { get; set; } = string.Empty;
            public string Name { get; set; } = string.Empty;
            public List<LayoutNodeDto> Layouts { get; set; } = new();
        }

        public sealed class RoomNodeDto
        {
            public string Id { get; set; } = string.Empty;
            public string Name { get; set; } = string.Empty;
            public List<BoardNodeDto> Boards { get; set; } = new();
        }

        public sealed class FacilityNodeDto
        {
            public string Id { get; set; } = string.Empty;
            public string Name { get; set; } = string.Empty;
            public List<RoomNodeDto> Rooms { get; set; } = new();
        }

        public sealed class NavigationTreeDto
        {
            public List<FacilityNodeDto> Facilities { get; set; } = new();
        }

        private readonly CBoardsContext _context;

        public NavigationController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<NavigationTreeDto>> GetTree()
        {
            var facilities = await _context.Facilities
                .AsNoTracking()
                .Include(f => f.Rooms)
                    .ThenInclude(r => r.Boards)
                        .ThenInclude(b => b.Layouts)
                .Select(f => new FacilityNodeDto
                {
                    Id = f.Id.ToString(),
                    Name = f.Name,
                    Rooms = f.Rooms.Select(r => new RoomNodeDto
                    {
                        Id = r.Id.ToString(),
                        Name = r.Name,
                        Boards = r.Boards.Select(b => new BoardNodeDto
                        {
                            Id = b.Id.ToString(),
                            Name = b.Name,
                            Layouts = b.Layouts.Select(l => new LayoutNodeDto
                            {
                                Id = l.Id.ToString(),
                                Name = l.Name,
                            }).ToList()
                        }).ToList()
                    }).ToList()
                })
                .ToListAsync();

            return Ok(new NavigationTreeDto
            {
                Facilities = facilities
            });
        }
    }
}