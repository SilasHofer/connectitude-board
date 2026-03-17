using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace api.Migrations
{
    /// <inheritdoc />
    public partial class AddBoardLayoutDisplayName : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
              // No-op: BoardLayouts and DisplayName are obsolete, handled by later migrations.
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
              // No-op: BoardLayouts and DisplayName are obsolete, handled by later migrations.
        }
    }
}
