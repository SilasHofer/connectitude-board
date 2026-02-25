using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;

namespace CBoards.Data.Entities
{
    public class Company
    {
        public string Name { get; set; } = null!;

        public ICollection<BoardLayout> BoardLayouts { get; set; } = new List<BoardLayout>();
    }

    public class BoardLayout
    {
        public string Name { get; set; } = null!;

        public string CompanyName { get; set; } = string.Empty;
        public Company Company { get; set; } = null!;

        public ICollection<Widget> Widgets { get; set; } = new List<Widget>();
    }

    public class Standup
    {
        public int Id { get; set; }
        public DateTime Date { get; set; }
        public string? Agenda { get; set; }
        public byte? Status { get; set; }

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
        public string Id { get; set; } = string.Empty;
        public string BoardLayoutName { get; set; } = string.Empty;
        public string? Type { get; set; }
        public float PosX { get; set; }
        public float PosY { get; set; }
        public float Width { get; set; }
        public float Height { get; set; }

        public BoardLayout BoardLayout { get; set; } = null!;
    }

    public class WidgetInput
    {
        public string Id { get; set; } = string.Empty;

        public string Widget_ID { get; set; } = string.Empty;
        public string Key { get; set; } = string.Empty;
        public string Value { get; set; } = string.Empty;

        public Widget Widget { get; set; } = null!;
    }

    public class WidgetGreenCross
    {
        public string CompanyName { get; set; } = string.Empty;

        public float PosX { get; set; }
        public float PosY { get; set; }

        public bool Exists { get; set; }

        public Company Company { get; set; } = null!;
    }

    public class WidgetQuality
    {
        public string CompanyName { get; set; } = string.Empty;

        public float PosX { get; set; }
        public float PosY { get; set; }

        public bool Exists { get; set; }

        public Company Company { get; set; } = null!;
    }

    public class WidgetCost
    {
        public string CompanyName { get; set; } = string.Empty;

        public float PosX { get; set; }
        public float PosY { get; set; }

        public bool Exists { get; set; }

        public Company Company { get; set; } = null!;
    }

    public class WidgetDelivery
    {
        public string CompanyName { get; set; } = string.Empty;

        public float PosX { get; set; }
        public float PosY { get; set; }

        public bool Exists { get; set; }

        public Company Company { get; set; } = null!;
    }

    public class WidgetPeople
    {
        public string CompanyName { get; set; } = string.Empty;

        public float PosX { get; set; }
        public float PosY { get; set; }

        public bool Exists { get; set; }

        public Company Company { get; set; } = null!;
    }

    public class GreenCrossEntry
    {
        public string CompanyName { get; set; } = string.Empty;

        public DateTime Date { get; set; }

        public int Safety { get; set; }

        public string Description { get; set; }

        public WidgetGreenCross WidgetGreenCross { get; set; } = null!;
    }

    public class BoardLayoutView
    {
        public string BoardLayoutName { get; set; }
        public string? WidgetId { get; set; }
        public string? WidgetType { get; set; }
        public float? PosX { get; set; }
        public float? PosY { get; set; }
        public float? Width { get; set; }
        public float? Height { get; set; }
        public string? WidgetInputKey { get; set; }
        public string? WidgetInputValue { get; set; }
    }
}