using Microsoft.EntityFrameworkCore;
using Api.Models;

namespace Api.Data
{
    public class CBoardsContext : DbContext
    {
        // Used by ASP.NET dependency injection (Production/Development via Program.cs)
        public CBoardsContext(DbContextOptions<CBoardsContext> options) : base(options)
        {
        }

        // Used by ManageDatabase / EF CLI tooling (new CBoardsContext() with no DI)
        public CBoardsContext() : base()
        {
        }

        // Fallback: only runs when no options were injected (e.g. EF CLI tools)
        protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
        {
            if (!optionsBuilder.IsConfigured)
            {
                // Check for env-var first (Docker / CI), then default to local file
                var conn = Environment.GetEnvironmentVariable("DATABASE_CONNECTION")
                    ?? "Data Source=app.db";

                bool isSqlServer = conn.Contains("Server=", StringComparison.OrdinalIgnoreCase)
                    || conn.Contains(".database.windows.net", StringComparison.OrdinalIgnoreCase);

                if (isSqlServer)
                    optionsBuilder.UseSqlServer(conn);
                else
                    optionsBuilder.UseSqlite(conn);
            }
        }

        public DbSet<Layout> Layouts => Set<Layout>();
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
        public DbSet<Facility> Facilities => Set<Facility>();
        public DbSet<Room> Rooms => Set<Room>();
        public DbSet<Board> Boards => Set<Board>();
        public DbSet<WidgetCalendarData> WidgetCalendarData => Set<WidgetCalendarData>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            // RELATIONSHIPS
            modelBuilder.Entity<Board>()
                .HasMany(b => b.Layouts)
                .WithMany(l => l.Boards)
                .UsingEntity(j => j.ToTable("BoardLayouts"));

            modelBuilder.Entity<Facility>()
                .HasOne(f => f.Company)
                .WithMany(c => c.Facilities)
                .HasForeignKey(f => f.CompanyId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<Room>()
                .HasOne(r => r.Facility)
                .WithMany(f => f.Rooms)
                .HasForeignKey(r => r.FacilityId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Board>()
                .HasOne(b => b.Room)
                .WithMany(r => r.Boards)
                .HasForeignKey(b => b.RoomId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Widget>()
                .HasOne(w => w.Layout)
                .WithMany(l => l.Widgets)
                .HasForeignKey(w => w.LayoutId);

            modelBuilder.Entity<UserDate>()
                .HasOne(ud => ud.User)
                .WithMany(u => u.UserDates)
                .HasForeignKey(ud => ud.UserId);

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
                .HasForeignKey(o => o.CurrentTaskId);

            modelBuilder.Entity<WidgetGreenCross>()
                .HasOne(w => w.Company)
                .WithOne()
                .HasForeignKey<WidgetGreenCross>(w => w.CompanyId);

            modelBuilder.Entity<WidgetQuality>()
                .HasOne(w => w.Company)
                .WithOne()
                .HasForeignKey<WidgetQuality>(w => w.CompanyId);

            modelBuilder.Entity<WidgetCost>()
                .HasOne(w => w.Company)
                .WithOne()
                .HasForeignKey<WidgetCost>(w => w.CompanyId);

            modelBuilder.Entity<WidgetDelivery>()
                .HasOne(w => w.Company)
                .WithOne()
                .HasForeignKey<WidgetDelivery>(w => w.CompanyId);

            modelBuilder.Entity<WidgetPeople>()
                .HasOne(w => w.Company)
                .WithOne()
                .HasForeignKey<WidgetPeople>(w => w.CompanyId);

            modelBuilder.Entity<GreenCrossEntry>()
                .HasOne(gce => gce.WidgetGreenCross)
                .WithMany()
                .HasForeignKey(gce => gce.WidgetGreenCrossId)
                .OnDelete(DeleteBehavior.Cascade);

            // Relationship: Widget has many WidgetCalendarData, WidgetCalendarData has one Widget
            modelBuilder.Entity<WidgetCalendarData>()
                .HasOne(wcd => wcd.Widget)
                .WithMany()
                .HasForeignKey(wcd => wcd.WidgetId)
                .OnDelete(DeleteBehavior.Cascade);

            // Example data to test
            modelBuilder.Entity<Operator>().HasData(
                new Operator { Id = 1, Name = "Elias", CurrentTaskId = 1 },
                new Operator { Id = 2, Name = "Silas", CurrentTaskId = 1 }
            );
            modelBuilder.Entity<WorkTask>().HasData(
                new WorkTask { Id = 1, Name = "Assemble Widget A", Description = "Put together the components of Widget A." }
            );
        }
    }
}
