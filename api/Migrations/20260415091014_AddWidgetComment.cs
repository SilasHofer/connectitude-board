using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace api.Migrations
{
    /// <inheritdoc />
    public partial class AddWidgetComment : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Comment already exists on Widgets in databases that were created before
            // the dev-branch merge accidentally removed it from the model. Only add it
            // when it is genuinely missing (i.e. fresh databases that skipped the
            // original Init_DB migration's copy of the column).
            migrationBuilder.Sql("""
                IF NOT EXISTS (
                    SELECT 1 FROM sys.columns
                    WHERE object_id = OBJECT_ID(N'[Widgets]') AND name = N'Comment'
                )
                BEGIN
                    ALTER TABLE [Widgets] ADD [Comment] nvarchar(max) NULL;
                END
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF EXISTS (
                    SELECT 1 FROM sys.columns
                    WHERE object_id = OBJECT_ID(N'[Widgets]') AND name = N'Comment'
                )
                BEGIN
                    ALTER TABLE [Widgets] DROP COLUMN [Comment];
                END
                """);
        }
    }
}
