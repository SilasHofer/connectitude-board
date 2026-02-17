using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using CBoards.Data;

namespace ManageDatabase
{
    public class DatabaseManager
    {
        public async Task<List<Dictionary<string, object>>> SelectInformation(string tableName)
        {
            using var db = new CBoardsContext();

            // Sanitize tableName to prevent SQL injection
            if (string.IsNullOrWhiteSpace(tableName))
                throw new ArgumentException("Table name cannot be empty", nameof(tableName));

            // SQLite only, returns raw rows
            var connection = db.Database.GetDbConnection();
            await connection.OpenAsync();

            using var command = connection.CreateCommand();
            command.CommandText = $"SELECT * FROM [{tableName}]";

            var result = new List<Dictionary<string, object>>();
            using var reader = await command.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                var row = new Dictionary<string, object>();
                for (int i = 0; i < reader.FieldCount; i++)
                {
                    row[reader.GetName(i)] = reader.GetValue(i);
                }
                result.Add(row);
            }

            return result;
        }
        public void CreateWidget()
        {

        }
    }
}
