using Microsoft.EntityFrameworkCore;

namespace Api.Data;

// Entity classes
public class BoardLayout
{
    public string Name { get; set; } = null!;
    public ICollection<Widget> Widgets { get; set; } = new List<Widget>();
}

public class Widget
{
    public int Id { get; set; }
    public string? BoardLayoutName { get; set; }
    public BoardLayout? BoardLayout { get; set; }
    public ICollection<WidgetInput> WidgetInputs { get; set; } = new List<WidgetInput>();
}

public class WidgetInput
{
    public int Widget_ID { get; set; }
    public Widget? Widget { get; set; }
}

public class Standup
{
    public int Id { get; set; }
    public ICollection<UserDate> UserDates { get; set; } = new List<UserDate>();
    public ICollection<LogEntry> LogEntries { get; set; } = new List<LogEntry>();
}

public class LogEntry
{
    public int StandupId { get; set; }
    public string Description { get; set; } = null!;
    public Standup? Standup { get; set; }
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
    public User? User { get; set; }
    public Standup? Standup { get; set; }
}

public class WorkTask
{
    public string Name { get; set; } = null!;
    public ICollection<Operator> Operators { get; set; } = new List<Operator>();
}

public class Operator
{
    public string Name { get; set; } = null!;
    public string? CurrentTaskName { get; set; }
    public WorkTask? CurrentTask { get; set; }
}

public class CBoardsContext : DbContext
{
    public CBoardsContext(DbContextOptions<CBoardsContext> options) : base(options)
    {
    }

    public DbSet<BoardLayout> BoardLayouts => Set<BoardLayout>();
    public DbSet<Widget> Widgets => Set<Widget>();
    public DbSet<WidgetInput> WidgetsInputs => Set<WidgetInput>();
    public DbSet<Standup> Standups => Set<Standup>();
    public DbSet<LogEntry> LogEntries => Set<LogEntry>();
    public DbSet<User> Users => Set<User>();
    public DbSet<UserDate> UserDates => Set<UserDate>();
    public DbSet<WorkTask> WorkTasks => Set<WorkTask>();
    public DbSet<Operator> Operators => Set<Operator>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // PRIMARY KEYS
        modelBuilder.Entity<BoardLayout>().HasKey(b => b.Name);
        modelBuilder.Entity<WorkTask>().HasKey(t => t.Name);
        modelBuilder.Entity<User>().HasKey(u => u.Name);
        modelBuilder.Entity<Standup>().HasKey(s => s.Id);
        modelBuilder.Entity<Widget>().HasKey(w => w.Id);
        modelBuilder.Entity<WidgetInput>().HasKey(w => w.Widget_ID);

        // COMPOSITE KEYS
        modelBuilder.Entity<UserDate>().HasKey(ud => new { ud.UserName, ud.StandupId });
        modelBuilder.Entity<LogEntry>().HasKey(le => new { le.StandupId, le.Description });
        modelBuilder.Entity<Operator>().HasKey(o => o.Name);

        // RELATIONSHIPS
        modelBuilder.Entity<Widget>()
            .HasOne(w => w.BoardLayout)
            .WithMany(b => b.Widgets)
            .HasForeignKey(w => w.BoardLayoutName);

        modelBuilder.Entity<WidgetInput>()
            .HasOne(wi => wi.Widget)
            .WithMany(w => w.WidgetInputs)
            .HasForeignKey(wi => wi.Widget_ID);

        modelBuilder.Entity<UserDate>()
            .HasOne(ud => ud.User)
            .WithMany(u => u.UserDates)
            .HasForeignKey(ud => ud.UserName);

        modelBuilder.Entity<UserDate>()
            .HasOne(ud => ud.Standup)
            .WithMany(s => s.UserDates)
            .HasForeignKey(ud => ud.StandupId);

        modelBuilder.Entity<LogEntry>()
            .HasOne(le => le.Standup)
            .WithMany(s => s.LogEntries)
            .HasForeignKey(le => le.StandupId);

        modelBuilder.Entity<Operator>()
            .HasOne(o => o.CurrentTask)
            .WithMany(t => t.Operators)
            .HasForeignKey(o => o.CurrentTaskName);
    }
}
