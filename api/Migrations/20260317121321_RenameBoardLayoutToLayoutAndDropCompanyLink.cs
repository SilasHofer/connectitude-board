using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace api.Migrations
{
    /// <inheritdoc />
    public partial class RenameBoardLayoutToLayoutAndDropCompanyLink : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Drop foreign key and index before dropping BoardLayoutId
            migrationBuilder.DropForeignKey(
                name: "FK_Widgets_BoardLayouts_BoardLayoutId",
                table: "Widgets");

            migrationBuilder.DropIndex(
                name: "IX_Widgets_BoardLayoutId",
                table: "Widgets");

            migrationBuilder.DropColumn(
                name: "BoardLayoutId",
                table: "Widgets");

            migrationBuilder.AddColumn<string>(
                name: "DisplayName",
                table: "Layouts",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DisplayName",
                table: "Layouts");

            migrationBuilder.AddColumn<int>(
                name: "BoardLayoutId",
                table: "Widgets",
                type: "int",
                nullable: false,
                defaultValue: 0);
        }
    }
}
