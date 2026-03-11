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
    public class BoardLayoutViewController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public BoardLayoutViewController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<BoardLayoutView>>> GetAll()
        {
            List<BoardLayoutView> views = await BuildBoardLayoutViewRows();
            return Ok(views);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<BoardLayoutView>> GetById(int id)
        {
            List<BoardLayoutView> views = await BuildBoardLayoutViewRows();
            BoardLayoutView? view = views.FirstOrDefault(v => v.Id == id);
            return view == null ? NotFound() : Ok(view);
        }

        [HttpPost]
        public async Task<ActionResult<BoardLayoutView>> Create(BoardLayoutView view)
        {
            return StatusCode(501, "BoardLayoutView is a computed read-only endpoint.");
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<BoardLayoutView>> Update(int id, BoardLayoutView view)
        {
            return StatusCode(501, "BoardLayoutView is a computed read-only endpoint.");
        }

        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            return StatusCode(501, "BoardLayoutView is a computed read-only endpoint.");
        }

        private async Task<List<BoardLayoutView>> BuildBoardLayoutViewRows()
        {
            List<BoardLayout> boardLayouts = await _context.BoardLayouts.AsNoTracking().ToListAsync();
            List<Widget> widgets = await _context.Widgets.AsNoTracking().ToListAsync();
            List<WidgetInput> widgetInputs = await _context.WidgetsInputs.AsNoTracking().ToListAsync();

            var rows = new List<BoardLayoutView>();
            int rowId = 1;

            foreach (BoardLayout board in boardLayouts)
            {
                List<Widget> boardWidgets = widgets.Where(w => w.BoardLayoutId == board.Id).ToList();

                if (boardWidgets.Count == 0)
                {
                    rows.Add(new BoardLayoutView
                    {
                        Id = rowId++,
                        BoardLayoutName = board.Name
                    });
                    continue;
                }

                foreach (Widget widget in boardWidgets)
                {
                    string widgetId = widget.Id.ToString();
                    List<WidgetInput> inputs = widgetInputs.Where(i => i.Widget_ID == widgetId).ToList();

                    if (inputs.Count == 0)
                    {
                        rows.Add(new BoardLayoutView
                        {
                            Id = rowId++,
                            BoardLayoutName = board.Name,
                            WidgetId = widgetId,
                            WidgetType = widget.Type,
                            PosX = widget.PosX,
                            PosY = widget.PosY,
                            Width = widget.Width,
                            Height = widget.Height
                        });
                        continue;
                    }

                    foreach (WidgetInput input in inputs)
                    {
                        rows.Add(new BoardLayoutView
                        {
                            Id = rowId++,
                            BoardLayoutName = board.Name,
                            WidgetId = widgetId,
                            WidgetType = widget.Type,
                            PosX = widget.PosX,
                            PosY = widget.PosY,
                            Width = widget.Width,
                            Height = widget.Height,
                            WidgetInputKey = input.Key,
                            WidgetInputValue = input.Value
                        });
                    }
                }
            }

            return rows;
        }
    }
}