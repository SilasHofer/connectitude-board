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
    public class LayoutViewController : ControllerBase
    {
        private readonly CBoardsContext _context;

        public LayoutViewController(CBoardsContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<LayoutView>>> GetAll()
        {
            List<LayoutView> views = await BuildLayoutViewRows();
            return Ok(views);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<LayoutView>> GetById(int id)
        {
            List<LayoutView> views = await BuildLayoutViewRows();
            LayoutView? view = views.FirstOrDefault(v => v.Id == id);
            return view == null ? NotFound() : Ok(view);
        }

        [HttpPost]
        public async Task<ActionResult<LayoutView>> Create(LayoutView view)
        {
            return StatusCode(501, "LayoutViewController is a computed read-only endpoint.");
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<LayoutView>> Update(int id, LayoutView view)
        {
            return StatusCode(501, "LayoutViewController is a computed read-only endpoint.");
        }

        [HttpDelete("{id:int}")]
        public async Task<ActionResult> Delete(int id)
        {
            return StatusCode(501, "LayoutViewController is a computed read-only endpoint.");
        }

        private async Task<List<LayoutView>> BuildLayoutViewRows()
        {



            List<Layout> layouts = await _context.Layouts.AsNoTracking().ToListAsync();
            List<Widget> widgets = await _context.Widgets.AsNoTracking().ToListAsync();
            List<WidgetInput> widgetInputs = await _context.WidgetsInputs.AsNoTracking().ToListAsync();

            var rows = new List<LayoutView>();
            int rowId = 1;

            foreach (Layout layout in layouts)
            {
                List<Widget> layoutWidgets = widgets.Where(w => w.LayoutId == layout.Id).ToList();

                if (layoutWidgets.Count == 0)
                {
                    rows.Add(new LayoutView
                    {
                        Id = rowId++,
                        LayoutName = layout.Name
                    });
                    continue;
                }

                foreach (Widget widget in layoutWidgets)
                {
                    string widgetId = widget.Id.ToString();
                    List<WidgetInput> inputs = widgetInputs.Where(i => i.Widget_ID == widgetId).ToList();

                    if (inputs.Count == 0)
                    {
                        rows.Add(new LayoutView
                        {
                            Id = rowId++,
                            LayoutName = layout.Name,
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
                        rows.Add(new LayoutView
                        {
                            Id = rowId++,
                            LayoutName = layout.Name,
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