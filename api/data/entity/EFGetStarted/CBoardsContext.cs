using Microsoft.EntityFrameworkCore;
using CBoards.Data.Entities;
using System.IO;

namespace CBoards.Data
{
    public class CBoardsContext : DbContext
    {
        public DbSet<BoardLayout> BoardLayouts => Set<BoardLayout>();
        public DbSet<Widget> Widgets => Set<Widget>();
        public DbSet<WidgetInput> WidgetsInputs => Set<WidgetInput>();
        public DbSet<Standup> Standups => Set<Standup>();
        public DbSet<LogEntry> LogEntries => Set<LogEntry>();
        public DbSet<User> Users => Set<User>();
        public DbSet<UserDate> UserDates => Set<UserDate>();
        public DbSet<WorkTask> WorkTasks => Set<WorkTask>();
        public DbSet<Operator> Operators => Set<Operator>();
        public DbSet<WidgetGreenCross> WidgetGreenCrosses => Set<WidgetGreenCross>();
        public DbSet<WidgetQuality> WidgetQualities => Set<WidgetQuality>();
        public DbSet<WidgetCost> WidgetCosts => Set<WidgetCost>();
        public DbSet<WidgetDelivery> WidgetDeliveries => Set<WidgetDelivery>();
        public DbSet<WidgetPeople> WidgetPeoples => Set<WidgetPeople>();
        public DbSet<GreenCrossEntry> GreenCrossEntries => Set<GreenCrossEntry>();
        public DbSet<Company> Companies => Set<Company>();

        public string DbPath { get; }

        public CBoardsContext()
        {
            var folder = Environment.CurrentDirectory;
            DbPath = Path.Join(folder, "cboards.db");
        }

        protected override void OnConfiguring(DbContextOptionsBuilder options)
            => options.UseSqlite($"Data Source={DbPath}");

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            // PRIMARY KEYS
            modelBuilder.Entity<Company>()
                .HasKey(c => c.Name);

            modelBuilder.Entity<BoardLayout>()
                .HasKey(b => b.Name);

            modelBuilder.Entity<WorkTask>()
                .HasKey(t => t.Name);

            modelBuilder.Entity<User>()
                .HasKey(u => u.Name);

            modelBuilder.Entity<Standup>()
                .HasKey(s => s.Id);

            modelBuilder.Entity<Widget>()
                .HasKey(w => w.Id);

            modelBuilder.Entity<WidgetInput>()
                .HasKey(wi => wi.Id);

            modelBuilder.Entity<WidgetGreenCross>()
                .HasKey(w => w.CompanyName);

            modelBuilder.Entity<WidgetQuality>()
                .HasKey(w => w.CompanyName);

            modelBuilder.Entity<WidgetCost>()
                .HasKey(w => w.CompanyName);

            modelBuilder.Entity<WidgetDelivery>()
                .HasKey(w => w.CompanyName);

            modelBuilder.Entity<WidgetPeople>()
                .HasKey(w => w.CompanyName);

            modelBuilder.Entity<GreenCrossEntry>()
                .HasKey(gce => new { gce.CompanyName, gce.Date });

            // COMPOSITE KEYS
            modelBuilder.Entity<UserDate>()
                .HasKey(ud => new { ud.UserName, ud.StandupId });

            modelBuilder.Entity<LogEntry>()
                .HasKey(le => new { le.StandupId, le.Description });

            modelBuilder.Entity<Operator>()
                .HasKey(o => o.Name);

            // RELATIONSHIPS

            modelBuilder.Entity<BoardLayout>()
                .HasOne(b => b.Company)
                .WithMany(c => c.BoardLayouts)
                .HasForeignKey(b => b.CompanyName)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Widget>()
                .HasOne(w => w.BoardLayout)
                .WithMany(b => b.Widgets)
                .HasForeignKey(w => w.BoardLayoutName);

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

            modelBuilder.Entity<WidgetGreenCross>()
                .HasOne(w => w.Company)
                .WithOne()
                .HasForeignKey<WidgetGreenCross>(w => w.CompanyName);

            modelBuilder.Entity<WidgetQuality>()
                .HasOne(w => w.Company)
                .WithOne()
                .HasForeignKey<WidgetQuality>(w => w.CompanyName);

            modelBuilder.Entity<WidgetCost>()
                .HasOne(w => w.Company)
                .WithOne()
                .HasForeignKey<WidgetCost>(w => w.CompanyName);

            modelBuilder.Entity<WidgetDelivery>()
                .HasOne(w => w.Company)
                .WithOne()
                .HasForeignKey<WidgetDelivery>(w => w.CompanyName);

            modelBuilder.Entity<WidgetPeople>()
                .HasOne(w => w.Company)
                .WithOne()
                .HasForeignKey<WidgetPeople>(w => w.CompanyName);

            modelBuilder.Entity<GreenCrossEntry>()
                .HasOne(gce => gce.WidgetGreenCross)
                .WithMany()
                .HasForeignKey(gce => gce.CompanyName)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}