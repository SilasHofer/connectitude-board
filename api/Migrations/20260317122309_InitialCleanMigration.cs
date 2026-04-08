using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace api.Migrations
{
    /// <inheritdoc />
    public partial class InitialCleanMigration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Widgets_BoardLayouts_BoardLayoutId",
                table: "Widgets");

            migrationBuilder.DropTable(
                name: "BoardLayouts");

            migrationBuilder.RenameColumn(
                name: "BoardLayoutId",
                table: "Widgets",
                newName: "LayoutId");

            migrationBuilder.RenameIndex(
                name: "IX_Widgets_BoardLayoutId",
                table: "Widgets",
                newName: "IX_Widgets_LayoutId");

            migrationBuilder.AddColumn<int>(
                name: "CompanyId",
                table: "Facilities",
                type: "int",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Layouts",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Name = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    BoardId = table.Column<int>(type: "int", nullable: true),
                    DisplayName = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Layouts", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Layouts_Boards_BoardId",
                        column: x => x.BoardId,
                        principalTable: "Boards",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Facilities_CompanyId",
                table: "Facilities",
                column: "CompanyId");

            migrationBuilder.CreateIndex(
                name: "IX_Layouts_BoardId",
                table: "Layouts",
                column: "BoardId");

            migrationBuilder.AddForeignKey(
                name: "FK_Facilities_Companies_CompanyId",
                table: "Facilities",
                column: "CompanyId",
                principalTable: "Companies",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_Widgets_Layouts_LayoutId",
                table: "Widgets",
                column: "LayoutId",
                principalTable: "Layouts",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Facilities_Companies_CompanyId",
                table: "Facilities");

            migrationBuilder.DropForeignKey(
                name: "FK_Widgets_Layouts_LayoutId",
                table: "Widgets");

            migrationBuilder.DropTable(
                name: "Layouts");

            migrationBuilder.DropIndex(
                name: "IX_Facilities_CompanyId",
                table: "Facilities");

            migrationBuilder.DropColumn(
                name: "CompanyId",
                table: "Facilities");

            migrationBuilder.RenameColumn(
                name: "LayoutId",
                table: "Widgets",
                newName: "BoardLayoutId");

            migrationBuilder.RenameIndex(
                name: "IX_Widgets_LayoutId",
                table: "Widgets",
                newName: "IX_Widgets_BoardLayoutId");

            migrationBuilder.CreateTable(
                name: "BoardLayouts",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    CompanyId = table.Column<int>(type: "int", nullable: false),
                    CompanyName = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BoardLayouts", x => x.Id);
                    table.ForeignKey(
                        name: "FK_BoardLayouts_Companies_CompanyId",
                        column: x => x.CompanyId,
                        principalTable: "Companies",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_BoardLayouts_CompanyId",
                table: "BoardLayouts",
                column: "CompanyId");

            migrationBuilder.AddForeignKey(
                name: "FK_Widgets_BoardLayouts_BoardLayoutId",
                table: "Widgets",
                column: "BoardLayoutId",
                principalTable: "BoardLayouts",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
