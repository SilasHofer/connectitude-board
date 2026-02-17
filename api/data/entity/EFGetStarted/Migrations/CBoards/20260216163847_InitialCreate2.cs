using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EFGetStarted.Migrations.CBoards
{
    /// <inheritdoc />
    public partial class InitialCreate2 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Preset",
                table: "Widgets");

            migrationBuilder.AlterColumn<string>(
                name: "Id",
                table: "Widgets",
                type: "TEXT",
                nullable: false,
                oldClrType: typeof(int),
                oldType: "INTEGER")
                .OldAnnotation("Sqlite:Autoincrement", true);

            migrationBuilder.AddColumn<int>(
                name: "Height",
                table: "Widgets",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "PosX",
                table: "Widgets",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "PosY",
                table: "Widgets",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "Width",
                table: "Widgets",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "WidgetsInputs",
                columns: table => new
                {
                    Widget_ID = table.Column<string>(type: "TEXT", nullable: false),
                    Key = table.Column<string>(type: "TEXT", nullable: false),
                    Value = table.Column<string>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WidgetsInputs", x => x.Widget_ID);
                    table.ForeignKey(
                        name: "FK_WidgetsInputs_Widgets_Widget_ID",
                        column: x => x.Widget_ID,
                        principalTable: "Widgets",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "WidgetsInputs");

            migrationBuilder.DropColumn(
                name: "Height",
                table: "Widgets");

            migrationBuilder.DropColumn(
                name: "PosX",
                table: "Widgets");

            migrationBuilder.DropColumn(
                name: "PosY",
                table: "Widgets");

            migrationBuilder.DropColumn(
                name: "Width",
                table: "Widgets");

            migrationBuilder.AlterColumn<int>(
                name: "Id",
                table: "Widgets",
                type: "INTEGER",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "TEXT")
                .Annotation("Sqlite:Autoincrement", true);

            migrationBuilder.AddColumn<string>(
                name: "Preset",
                table: "Widgets",
                type: "TEXT",
                nullable: true);
        }
    }
}
