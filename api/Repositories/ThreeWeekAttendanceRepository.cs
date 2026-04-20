using System.Text.Json;
using Api.Data;
using Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Api.Repositories;

public class ThreeWeekAttendanceRepository : IWidgetStateRepository
{
    private readonly CBoardsContext _db;

    public ThreeWeekAttendanceRepository(CBoardsContext db) => _db = db;

    public async Task<string?> GetAsync(string boardId, string widgetId)
    {
        var config = await _db.AttendanceConfigs
            .FirstOrDefaultAsync(c => c.BoardId == boardId && c.WidgetId == widgetId);

        if (config == null) return null;

        var people = await _db.AttendancePeople
            .Where(p => p.BoardId == boardId && p.WidgetId == widgetId)
            .OrderBy(p => p.PersonOrder)
            .Include(p => p.Days)
            .ToListAsync();

        var result = new
        {
            startMonday = DateTime.SpecifyKind(config.StartMonday, DateTimeKind.Utc),
            daysPerWeek = config.DaysPerWeek,
            people = people.Select(p => new
            {
                name = p.Name,
                role = p.Role,
                task = p.Task ?? "",
                days = p.Days
                    .OrderBy(d => d.Date)
                    .Select(d => new
                    {
                        date = d.Date.ToDateTime(TimeOnly.MinValue),
                        status = d.Status
                    })
            })
        };

        return JsonSerializer.Serialize(result);
    }

    public async Task SaveAsync(string boardId, string widgetId, string json)
    {
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;

        var startMonday = root.GetProperty("startMonday").GetDateTime();
        var daysPerWeek = root.GetProperty("daysPerWeek").GetInt32();

        // Upsert config
        var config = await _db.AttendanceConfigs
            .FirstOrDefaultAsync(c => c.BoardId == boardId && c.WidgetId == widgetId);

        if (config == null)
        {
            config = new AttendanceConfig { BoardId = boardId, WidgetId = widgetId };
            _db.AttendanceConfigs.Add(config);
        }
        config.StartMonday = startMonday;
        config.DaysPerWeek = daysPerWeek;

        // Load existing people with their days
        var existingPeople = await _db.AttendancePeople
            .Where(p => p.BoardId == boardId && p.WidgetId == widgetId)
            .Include(p => p.Days)
            .ToListAsync();

        var existingByName = existingPeople.ToDictionary(p => p.Name);

        var incomingPeople = root.GetProperty("people").EnumerateArray().ToList();
        var incomingNames = incomingPeople.Select(p => p.GetProperty("name").GetString()!).ToHashSet();

        for (int i = 0; i < incomingPeople.Count; i++)
        {
            var personEl = incomingPeople[i];
            var name = personEl.GetProperty("name").GetString()!;
            var role = personEl.GetProperty("role").GetString()!;
            var task = personEl.TryGetProperty("task", out var t) ? t.GetString() : null;

            AttendancePerson person;
            if (existingByName.TryGetValue(name, out var existing))
            {
                person = existing;
                person.Role = role;
                person.Task = task;
                person.PersonOrder = i;
            }
            else
            {
                person = new AttendancePerson
                {
                    BoardId = boardId,
                    WidgetId = widgetId,
                    Name = name,
                    Role = role,
                    Task = task,
                    PersonOrder = i
                };
                _db.AttendancePeople.Add(person);
                await _db.SaveChangesAsync(); // Need Id before inserting days
            }

            // Upsert days
            var existingDaysByDate = person.Days.ToDictionary(d => d.Date);
            var incomingDays = personEl.GetProperty("days").EnumerateArray().ToList();
            var incomingDates = new HashSet<DateOnly>();

            foreach (var dayEl in incomingDays)
            {
                var date = DateOnly.FromDateTime(dayEl.GetProperty("date").GetDateTime());
                var status = dayEl.GetProperty("status").GetString()!;
                incomingDates.Add(date);

                if (existingDaysByDate.TryGetValue(date, out var dayRow))
                {
                    dayRow.Status = status;
                }
                else
                {
                    _db.AttendanceDays.Add(new AttendanceDay
                    {
                        PersonId = person.Id,
                        Date = date,
                        Status = status
                    });
                }
            }

            _db.AttendanceDays.RemoveRange(person.Days.Where(d => !incomingDates.Contains(d.Date)));
        }

        // Remove people no longer in the list
        _db.AttendancePeople.RemoveRange(existingPeople.Where(p => !incomingNames.Contains(p.Name)));

        await _db.SaveChangesAsync();
    }

    public async Task DeleteAsync(string boardId, string widgetId)
    {
        var config = await _db.AttendanceConfigs
            .FirstOrDefaultAsync(c => c.BoardId == boardId && c.WidgetId == widgetId);

        var people = await _db.AttendancePeople
            .Where(p => p.BoardId == boardId && p.WidgetId == widgetId)
            .Include(p => p.Days)
            .ToListAsync();

        if (config == null && people.Count == 0) return;

        foreach (var person in people)
        {
            _db.AttendanceDays.RemoveRange(person.Days);
        }
        _db.AttendancePeople.RemoveRange(people);
        if (config != null) _db.AttendanceConfigs.Remove(config);

        await _db.SaveChangesAsync();
    }
}
