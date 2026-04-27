using Api.Data;
using Api.Models;

namespace Api.Repositories;

public class WidgetStateRepositoryRegistry : IWidgetStateRepositoryRegistry
{
    private readonly Dictionary<string, IWidgetStateRepository> _repos;

    public WidgetStateRepositoryRegistry(CBoardsContext db)
    {
        _repos = new Dictionary<string, IWidgetStateRepository>(StringComparer.OrdinalIgnoreCase)
        {
            ["todo"]                  = new TodoStateRepository(db),
            ["five-s"]                = new FiveSStateRepository(db),
            ["five-s-custom-tasks"]   = new FiveSCustomTasksRepository(db),
            ["three-week-attendance"] = new ThreeWeekAttendanceRepository(db),
            ["calendar"]              = new CalendarStateRepository(db),
            ["green-cross"]           = new CalendarStateRepository(db),
        };
    }

    public IWidgetStateRepository? Get(string widgetType)
        => _repos.TryGetValue(widgetType, out var repo) ? repo : null;
}
