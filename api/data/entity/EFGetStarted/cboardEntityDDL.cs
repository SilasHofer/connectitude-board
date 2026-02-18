using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;

namespace CBoards.Data.Entities
{
    public class BoardLayout
    {
        public string Name { get; set; } = null!;

        public ICollection<Widget> Widgets { get; set; } = new List<Widget>();

    }

    public class Standup
    {
        public int Id { get; set; }
        public DateTime Date { get; set; }
        public string? Agenda { get; set; }
        public byte? Status { get; set; }  // No problem / Near miss / Incident

        public ICollection<LogEntry> LogEntries { get; set; } = new List<LogEntry>();
        public ICollection<UserDate> UserDates { get; set; } = new List<UserDate>();
    }

    public class LogEntry
    {
        public int StandupId { get; set; }
        public string? Description { get; set; }

        public Standup Standup { get; set; } = null!;
    }

    public class WorkTask
    {
        public string Name { get; set; } = null!;
        public string? Description { get; set; }

        public ICollection<Operator> Operators { get; set; } = new List<Operator>();
    }

    public class Operator
    {
        public string Name { get; set; } = null!;
        public string CurrentTaskName { get; set; } = null!;

        public WorkTask CurrentTask { get; set; } = null!;
    }

    public class User
    {
        public string Name { get; set; } = null!;

        public ICollection<UserDate> UserDates { get; set; } = new List<UserDate>();
    }

    public class UserDate
    {
        public string UserName { get; set; } = null!;
        public int StandupId { get; set; }
        public byte? IsPresent { get; set; }

        public User User { get; set; } = null!;
        public Standup Standup { get; set; } = null!;
    }

public class Widget
{
    public string Id { get; set; } = string.Empty;   // initialized to avoid CS8618
    public string BoardLayoutName { get; set; } = string.Empty;
    public string? Type { get; set; }
    public float PosX { get; set; }
    public float PosY { get; set; }
    public float Width { get; set; }
    public float Height { get; set; }

    public BoardLayout BoardLayout { get; set; } = null!;

    public ICollection<WidgetInput> WidgetInputs { get; set; } = new List<WidgetInput>();
}

public class WidgetInput
{
    public string Widget_ID { get; set; } = string.Empty;
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;

    public Widget Widget { get; set; } = null!;
}

public class WidgetGreenCross
{
    public int Id { get; set; }
    public float PosX { get; set; }
    public float PosY { get; set; }

    public ICollection<GreenCrossEntry> Entries { get; set; } = new List<GreenCrossEntry>();
}

public class GreenCrossEntry
{
    // FK → WidgetGreenCross.Id
    public int WidgetGreenCrossId { get; set; }

    public DateTime Date { get; set; }

    public int Safety { get; set; }  // 1 = green, 2 = yellow, 3 = red

    public string Description { get; set; }

    public WidgetGreenCross WidgetGreenCross { get; set; } = null!;
}

}
