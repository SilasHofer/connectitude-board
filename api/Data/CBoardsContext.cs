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
        public DbSet<FiveSAuditItem> FiveSAuditItems => Set<FiveSAuditItem>();
        public DbSet<AttendanceConfig> AttendanceConfigs => Set<AttendanceConfig>();
        public DbSet<AttendancePerson> AttendancePeople => Set<AttendancePerson>();
        public DbSet<AttendanceDay> AttendanceDays => Set<AttendanceDay>();
        public DbSet<TodoBoard> TodoBoards => Set<TodoBoard>();
        public DbSet<TodoColumn> TodoColumns => Set<TodoColumn>();
        public DbSet<TodoTask> TodoTasks => Set<TodoTask>();
        public DbSet<TodoTaskAssignee> TodoTaskAssignees => Set<TodoTaskAssignee>();
        public DbSet<FiveSCustomAuditItem> FiveSCustomAuditItems => Set<FiveSCustomAuditItem>();
        public DbSet<FiveSCustomTaskDef> FiveSCustomTaskDefs => Set<FiveSCustomTaskDef>();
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

            modelBuilder.Entity<FiveSAuditItem>()
                            .HasIndex(i => new { i.BoardId, i.WidgetId, i.ItemId })
                            .IsUnique();

            modelBuilder.Entity<AttendanceConfig>()
                .HasIndex(c => new { c.BoardId, c.WidgetId })
                .IsUnique();

            modelBuilder.Entity<AttendancePerson>()
                .HasIndex(p => new { p.BoardId, p.WidgetId, p.Name })
                .IsUnique();

            modelBuilder.Entity<AttendancePerson>()
                .HasMany(p => p.Days)
                .WithOne(d => d.Person)
                .HasForeignKey(d => d.PersonId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<AttendanceDay>()
                .HasIndex(d => new { d.PersonId, d.Date })
                .IsUnique();

            modelBuilder.Entity<TodoBoard>()
                .HasIndex(b => new { b.BoardId, b.WidgetId })
                .IsUnique();

            modelBuilder.Entity<TodoBoard>()
                .HasMany(b => b.Columns)
                .WithOne(c => c.Board)
                .HasForeignKey(c => c.TodoBoardId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<TodoColumn>()
                .HasIndex(c => new { c.TodoBoardId, c.ColumnId })
                .IsUnique();

            modelBuilder.Entity<TodoColumn>()
                .HasMany(c => c.Tasks)
                .WithOne(t => t.Column)
                .HasForeignKey(t => t.TodoColumnId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<TodoTask>()
                .HasIndex(t => new { t.TodoColumnId, t.TaskId })
                .IsUnique();

            modelBuilder.Entity<TodoTask>()
                .HasMany(t => t.Assignees)
                .WithOne(a => a.Task)
                .HasForeignKey(a => a.TodoTaskId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<FiveSCustomAuditItem>()
                .HasIndex(i => new { i.BoardId, i.WidgetId, i.ItemId })
                .IsUnique();

            modelBuilder.Entity<FiveSCustomAuditItem>()
                .HasMany(i => i.TaskDefs)
                .WithOne(t => t.AuditItem)
                .HasForeignKey(t => t.AuditItemId)
                .OnDelete(DeleteBehavior.Cascade);

        }
    }
}
