using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace api.Migrations
{
    /// <inheritdoc />
    public partial class AddOperator : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "WorkTasks",
                columns: new[] { "Id", "Description", "Name" },
                values: new object[] { 1, "Put together the components of Widget A.", "Assemble Widget A" });

            migrationBuilder.InsertData(
                table: "Operators",
                columns: new[] { "Id", "CurrentTaskId", "Name" },
                values: new object[,]
                {
                    { 1, 1, "Elias" },
                    { 2, 1, "Silas" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "Operators",
                keyColumn: "Id",
                keyValue: 1);

            migrationBuilder.DeleteData(
                table: "Operators",
                keyColumn: "Id",
                keyValue: 2);

            migrationBuilder.DeleteData(
                table: "WorkTasks",
                keyColumn: "Id",
                keyValue: 1);
        }
    }
}
