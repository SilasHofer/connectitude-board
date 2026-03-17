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
            migrationBuilder.DropForeignKey(
                name: "FK_Widgets_BoardLayouts_BoardLayoutId",
                table: "Widgets");

            migrationBuilder.DropForeignKey(
                name: "FK_BoardLayouts_Companies_CompanyId",
                table: "BoardLayouts");

            migrationBuilder.RenameColumn(
                name: "BoardLayoutId",
                table: "Widgets",
                newName: "LayoutId");

            migrationBuilder.RenameIndex(
                name: "IX_Widgets_BoardLayoutId",
                table: "Widgets",
                newName: "IX_Widgets_LayoutId");

            migrationBuilder.RenameTable(
                name: "BoardLayouts",
                newName: "Layouts");

            migrationBuilder.RenameIndex(
                name: "IX_BoardLayouts_CompanyId",
                table: "Layouts",
                newName: "IX_Layouts_CompanyId");

            migrationBuilder.DropPrimaryKey(
                name: "PK_BoardLayouts",
                table: "Layouts");

            migrationBuilder.AddPrimaryKey(
                name: "PK_Layouts",
                table: "Layouts",
                column: "Id");

            migrationBuilder.AddColumn<int>(
                name: "CompanyId",
                table: "Facilities",
                type: "int",
                nullable: true);

            migrationBuilder.DropIndex(
                name: "IX_Layouts_CompanyId",
                table: "Layouts");

            migrationBuilder.DropColumn(
                name: "CompanyId",
                table: "Layouts");

            migrationBuilder.DropColumn(
                name: "CompanyName",
                table: "Layouts");

            migrationBuilder.AddColumn<int>(
                name: "BoardId",
                table: "Layouts",
                type: "int",
                nullable: true);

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
                name: "FK_Layouts_Boards_BoardId",
                table: "Layouts",
                column: "BoardId",
                principalTable: "Boards",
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
                name: "FK_Layouts_Boards_BoardId",
                table: "Layouts");

            migrationBuilder.DropForeignKey(
                name: "FK_Widgets_Layouts_LayoutId",
                table: "Widgets");

            migrationBuilder.DropIndex(
                name: "IX_Layouts_BoardId",
                table: "Layouts");

            migrationBuilder.DropPrimaryKey(
                name: "PK_Layouts",
                table: "Layouts");

            migrationBuilder.DropIndex(
                name: "IX_Facilities_CompanyId",
                table: "Facilities");

            migrationBuilder.DropColumn(
                name: "BoardId",
                table: "Layouts");

            migrationBuilder.AddColumn<int>(
                name: "CompanyId",
                table: "Layouts",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "CompanyName",
                table: "Layouts",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateIndex(
                name: "IX_Layouts_CompanyId",
                table: "Layouts",
                column: "CompanyId");

            migrationBuilder.AddForeignKey(
                name: "FK_Layouts_Companies_CompanyId",
                table: "Layouts",
                column: "CompanyId",
                principalTable: "Companies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.RenameTable(
                name: "Layouts",
                newName: "BoardLayouts");

            migrationBuilder.RenameIndex(
                name: "IX_Layouts_CompanyId",
                table: "BoardLayouts",
                newName: "IX_BoardLayouts_CompanyId");

            migrationBuilder.AddPrimaryKey(
                name: "PK_BoardLayouts",
                table: "BoardLayouts",
                column: "Id");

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
