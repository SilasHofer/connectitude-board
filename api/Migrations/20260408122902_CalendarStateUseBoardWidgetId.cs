using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace api.Migrations
{
    /// <inheritdoc />
    public partial class CalendarStateUseBoardWidgetId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_WidgetCalendarData_Widgets_WidgetId",
                table: "WidgetCalendarData");

            migrationBuilder.DropIndex(
                name: "IX_WidgetCalendarData_WidgetId",
                table: "WidgetCalendarData");

            migrationBuilder.AlterColumn<string>(
                name: "WidgetId",
                table: "WidgetCalendarData",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(int),
                oldType: "int");

            migrationBuilder.AddColumn<string>(
                name: "BoardId",
                table: "WidgetCalendarData",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BoardId",
                table: "WidgetCalendarData");

            migrationBuilder.AlterColumn<int>(
                name: "WidgetId",
                table: "WidgetCalendarData",
                type: "int",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.CreateIndex(
                name: "IX_WidgetCalendarData_WidgetId",
                table: "WidgetCalendarData",
                column: "WidgetId");

            migrationBuilder.AddForeignKey(
                name: "FK_WidgetCalendarData_Widgets_WidgetId",
                table: "WidgetCalendarData",
                column: "WidgetId",
                principalTable: "Widgets",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
