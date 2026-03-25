using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace api.Migrations
{
    /// <inheritdoc />
    public partial class BoardLayoutManyToMany : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Layouts_Boards_BoardId",
                table: "Layouts");

            migrationBuilder.DropIndex(
                name: "IX_Layouts_BoardId",
                table: "Layouts");

            migrationBuilder.DropColumn(
                name: "BoardId",
                table: "Layouts");

            migrationBuilder.CreateTable(
                name: "BoardLayouts",
                columns: table => new
                {
                    BoardsId = table.Column<int>(type: "int", nullable: false),
                    LayoutsId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BoardLayouts", x => new { x.BoardsId, x.LayoutsId });
                    table.ForeignKey(
                        name: "FK_BoardLayouts_Boards_BoardsId",
                        column: x => x.BoardsId,
                        principalTable: "Boards",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_BoardLayouts_Layouts_LayoutsId",
                        column: x => x.LayoutsId,
                        principalTable: "Layouts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_BoardLayouts_LayoutsId",
                table: "BoardLayouts",
                column: "LayoutsId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "BoardLayouts");

            migrationBuilder.AddColumn<int>(
                name: "BoardId",
                table: "Layouts",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Layouts_BoardId",
                table: "Layouts",
                column: "BoardId");

            migrationBuilder.AddForeignKey(
                name: "FK_Layouts_Boards_BoardId",
                table: "Layouts",
                column: "BoardId",
                principalTable: "Boards",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }
    }
}
