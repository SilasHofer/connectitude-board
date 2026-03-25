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

        }
    }
}
