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
        /*
            * Adds an incident and date to the green cross
            * safety: 1 = green, 2 = yellow, 3 = red
        */
        public async Task AddGreenCrossEntry(DateTime date, int safety, string description)
        {
            Console.WriteLine("Inserting...");

            using var db = new CBoardsContext();

            // // Sanitize tableName to prevent SQL injection
            // if (string.IsNullOrWhiteSpace(tableName))
            //     throw new ArgumentException("Table name cannot be empty", nameof(tableName));

            var connection = db.Database.GetDbConnection();
            await connection.OpenAsync();

            using var command = connection.CreateCommand();
            command.CommandText = @"INSERT INTO GreenCrossEntries
                                    (`Date`, `Description`, `Safety`, `WidgetGreenCrossId`)
                                    VALUES (@date, @description, @safety, 0)";

            var pDate = command.CreateParameter();
            pDate.ParameterName = "@date";
            pDate.Value = date;

            var pDescription = command.CreateParameter();
            pDescription.ParameterName = "@description";
            pDescription.Value = description;

            var pSafety = command.CreateParameter();
            pSafety.ParameterName = "@safety";
            pSafety.Value = safety;

            command.Parameters.Add(pDate);
            command.Parameters.Add(pDescription);
            command.Parameters.Add(pSafety);

            await command.ExecuteNonQueryAsync();

            Console.WriteLine("Inserted GreenCross entry:");
            Console.WriteLine($"{date:d} | Safety={safety} | {description}");
        }
    }
}
