using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace api.Migrations
{
    /// <inheritdoc />
    public partial class TablesForWidgetDataSaving : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AttendanceConfigs",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    BoardId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    WidgetId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    StartMonday = table.Column<DateTime>(type: "datetime2", nullable: false),
                    DaysPerWeek = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AttendanceConfigs", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "AttendancePeople",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    BoardId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    WidgetId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    Role = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Task = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    PersonOrder = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AttendancePeople", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "FiveSAuditItems",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    BoardId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    WidgetId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    ItemId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    Area = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Notes = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Date = table.Column<DateTime>(type: "datetime2", nullable: false),
                    SortScore = table.Column<int>(type: "int", nullable: false),
                    SetInOrderScore = table.Column<int>(type: "int", nullable: false),
                    ShineScore = table.Column<int>(type: "int", nullable: false),
                    StandardizeScore = table.Column<int>(type: "int", nullable: false),
                    SustainScore = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FiveSAuditItems", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "FiveSCustomAuditItems",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    BoardId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    WidgetId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    ItemId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    Area = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Notes = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Date = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FiveSCustomAuditItems", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "TodoBoards",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    BoardId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    WidgetId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TodoBoards", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "AttendanceDays",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PersonId = table.Column<int>(type: "int", nullable: false),
                    Date = table.Column<DateOnly>(type: "date", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AttendanceDays", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AttendanceDays_AttendancePeople_PersonId",
                        column: x => x.PersonId,
                        principalTable: "AttendancePeople",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "FiveSCustomTaskDefs",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    AuditItemId = table.Column<int>(type: "int", nullable: false),
                    TaskDefId = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Category = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    TaskOrder = table.Column<int>(type: "int", nullable: false),
                    Score = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FiveSCustomTaskDefs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_FiveSCustomTaskDefs_FiveSCustomAuditItems_AuditItemId",
                        column: x => x.AuditItemId,
                        principalTable: "FiveSCustomAuditItems",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "TodoColumns",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    TodoBoardId = table.Column<int>(type: "int", nullable: false),
                    ColumnId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ColOrder = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TodoColumns", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TodoColumns_TodoBoards_TodoBoardId",
                        column: x => x.TodoBoardId,
                        principalTable: "TodoBoards",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "TodoTasks",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    TodoColumnId = table.Column<int>(type: "int", nullable: false),
                    TaskId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    TaskOrder = table.Column<int>(type: "int", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TodoTasks", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TodoTasks_TodoColumns_TodoColumnId",
                        column: x => x.TodoColumnId,
                        principalTable: "TodoColumns",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "TodoTaskAssignees",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    TodoTaskId = table.Column<int>(type: "int", nullable: false),
                    AssigneeId = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    AssigneeName = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TodoTaskAssignees", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TodoTaskAssignees_TodoTasks_TodoTaskId",
                        column: x => x.TodoTaskId,
                        principalTable: "TodoTasks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AttendanceConfigs_BoardId_WidgetId",
                table: "AttendanceConfigs",
                columns: new[] { "BoardId", "WidgetId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AttendanceDays_PersonId_Date",
                table: "AttendanceDays",
                columns: new[] { "PersonId", "Date" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AttendancePeople_BoardId_WidgetId_Name",
                table: "AttendancePeople",
                columns: new[] { "BoardId", "WidgetId", "Name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_FiveSAuditItems_BoardId_WidgetId_ItemId",
                table: "FiveSAuditItems",
                columns: new[] { "BoardId", "WidgetId", "ItemId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_FiveSCustomAuditItems_BoardId_WidgetId_ItemId",
                table: "FiveSCustomAuditItems",
                columns: new[] { "BoardId", "WidgetId", "ItemId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_FiveSCustomTaskDefs_AuditItemId",
                table: "FiveSCustomTaskDefs",
                column: "AuditItemId");

            migrationBuilder.CreateIndex(
                name: "IX_TodoBoards_BoardId_WidgetId",
                table: "TodoBoards",
                columns: new[] { "BoardId", "WidgetId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_TodoColumns_TodoBoardId_ColumnId",
                table: "TodoColumns",
                columns: new[] { "TodoBoardId", "ColumnId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_TodoTaskAssignees_TodoTaskId",
                table: "TodoTaskAssignees",
                column: "TodoTaskId");

            migrationBuilder.CreateIndex(
                name: "IX_TodoTasks_TodoColumnId_TaskId",
                table: "TodoTasks",
                columns: new[] { "TodoColumnId", "TaskId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AttendanceConfigs");

            migrationBuilder.DropTable(
                name: "AttendanceDays");

            migrationBuilder.DropTable(
                name: "FiveSAuditItems");

            migrationBuilder.DropTable(
                name: "FiveSCustomTaskDefs");

            migrationBuilder.DropTable(
                name: "TodoTaskAssignees");

            migrationBuilder.DropTable(
                name: "AttendancePeople");

            migrationBuilder.DropTable(
                name: "FiveSCustomAuditItems");

            migrationBuilder.DropTable(
                name: "TodoTasks");

            migrationBuilder.DropTable(
                name: "TodoColumns");

            migrationBuilder.DropTable(
                name: "TodoBoards");
        }
    }
}
