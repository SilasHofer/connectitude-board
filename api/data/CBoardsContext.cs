// using System;
// using System.Collections.Generic;
// using System.Linq;
// using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Api.Models;

namespace Api.Data
{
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
}}
