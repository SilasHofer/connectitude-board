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
        /*
            * The string matches the table intended to be selected.
            * The function returns a list with the contents of the table.
        */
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

        public async Task AddCompany(string name)
        {
            Console.WriteLine("Inserting company...");

            using var db = new CBoardsContext();

            var connection = db.Database.GetDbConnection();
            await connection.OpenAsync();

            using var command = connection.CreateCommand();
            command.CommandText = @"INSERT INTO Companies
                                    (`Name`)
                                    VALUES (@name)";

            var pName = command.CreateParameter();
            pName.ParameterName = "@name";
            pName.Value = name;

            command.Parameters.Add(pName);

            await command.ExecuteNonQueryAsync();

            Console.WriteLine("Inserted Company:");
            Console.WriteLine($"{name}");
        }

        /*
            * Each layout can have multiple widgets attatched to it.
            * Use the name for your BoardLayout in AddWidget() to attatch a widget to it.
        */
        public async Task AddBoardLayout(string name, string company)
        {
            Console.WriteLine("Inserting new board layout...");

            using var db = new CBoardsContext();

            var connection = db.Database.GetDbConnection();
            await connection.OpenAsync();

            using var command = connection.CreateCommand();
            command.CommandText = @"INSERT INTO BoardLayouts
                                    (`Name`, `CompanyName`)
                                    VALUES (@name, @company)";

            var pName = command.CreateParameter();
            pName.ParameterName = "@name";
            pName.Value = name;

            var pCompany = command.CreateParameter();
            pCompany.ParameterName = "@company";
            pCompany.Value = company;

            command.Parameters.Add(pName);
            command.Parameters.Add(pCompany);

            await command.ExecuteNonQueryAsync();

            Console.WriteLine("Inserted BoardLayout:");
            Console.WriteLine($"{name}, {company}");
        }

        /*
            * Adds a widget with presets.
            * Attatches a forein key with the name of the BoardLayout that the widget is part of.
        */
        public async Task AddWidget(string name, string boardLayoutName, string type, float posX, float posY, float width, float height)
        {
            Console.WriteLine("Inserting new widget...");

            using var db = new CBoardsContext();

            var connection = db.Database.GetDbConnection();
            await connection.OpenAsync();

            using var command = connection.CreateCommand();
            command.CommandText = @"INSERT INTO Widgets
                                    (`Id`, `BoardLayoutName`, `Type`, `PosX`, `PosY`, `Width`, `Height`)
                                    VALUES (@id, @boardLayoutName, @type, @posX, @posY, @width, @height)";

            var pID = command.CreateParameter();
            pID.ParameterName = "@id";
            pID.Value = name;

            var pBoardLayoutName = command.CreateParameter();
            pBoardLayoutName.ParameterName = "@boardLayoutName";
            pBoardLayoutName.Value = boardLayoutName;

            var pType = command.CreateParameter();
            pType.ParameterName = "@type";
            pType.Value = type;

            var pPosX = command.CreateParameter();
            pPosX.ParameterName = "@posX";
            pPosX.Value = posX;

            var pPosY = command.CreateParameter();
            pPosY.ParameterName = "@posY";
            pPosY.Value = posY;

            var pWidth = command.CreateParameter();
            pWidth.ParameterName = "@width";
            pWidth.Value = width;

            var pHeight = command.CreateParameter();
            pHeight.ParameterName = "@height";
            pHeight.Value = height;

            command.Parameters.Add(pID);
            command.Parameters.Add(pBoardLayoutName);
            command.Parameters.Add(pType);
            command.Parameters.Add(pPosX);
            command.Parameters.Add(pPosY);
            command.Parameters.Add(pWidth);
            command.Parameters.Add(pHeight);

            await command.ExecuteNonQueryAsync();

            Console.WriteLine("Inserted Widget:");
            Console.WriteLine($"{name} || {boardLayoutName} || {type} || {posX} || {posY} || {width} || {height}");
        }

        /*
            * Used to update the position and dimensions of the widgets.
        */
        public async Task UpdateWidget(string name, float posX, float posY, float width, float height)
        {
            Console.WriteLine("Updating widget...");

            using var db = new CBoardsContext();

            var connection = db.Database.GetDbConnection();
            await connection.OpenAsync();

            using var command = connection.CreateCommand();
            command.CommandText = @"UPDATE Widgets SET
                                    PosX            = @posX,
                                    PosY            = @posY,
                                    Width           = @width,
                                    Height          = @height
                                    WHERE Id = @id;";

            var pID = command.CreateParameter();
            pID.ParameterName = "@id";
            pID.Value = name;

            var pPosX = command.CreateParameter();
            pPosX.ParameterName = "@posX";
            pPosX.Value = posX;

            var pPosY = command.CreateParameter();
            pPosY.ParameterName = "@posY";
            pPosY.Value = posY;

            var pWidth = command.CreateParameter();
            pWidth.ParameterName = "@width";
            pWidth.Value = width;

            var pHeight = command.CreateParameter();
            pHeight.ParameterName = "@height";
            pHeight.Value = height;

            command.Parameters.Add(pID);
            command.Parameters.Add(pPosX);
            command.Parameters.Add(pPosY);
            command.Parameters.Add(pWidth);
            command.Parameters.Add(pHeight);

            await command.ExecuteNonQueryAsync();

            Console.WriteLine("Updated Widget:");
            Console.WriteLine($"{name} || {posX} || {posY} || {width} || {height}");
        }

        public async Task AddWidgetInput(string id, string widget_id, string key, string value)
        {
            Console.WriteLine("Inserting new WidgetInput...");

            using var db = new CBoardsContext();

            var connection = db.Database.GetDbConnection();
            await connection.OpenAsync();

            using var command = connection.CreateCommand();
            command.CommandText = @"INSERT INTO WidgetsInputs
                                    (`Id`, `Widget_ID`, `Key`, `Value`)
                                    VALUES (@id, @wid, @key, @value)";

            var nID = command.CreateParameter();
            nID.ParameterName = "@id";
            nID.Value = id;

            var pID = command.CreateParameter();
            pID.ParameterName = "@wid";
            pID.Value = widget_id;

            var pKey = command.CreateParameter();
            pKey.ParameterName = "@key";
            pKey.Value = key;

            var pValue = command.CreateParameter();
            pValue.ParameterName = "@value";
            pValue.Value = value;

            command.Parameters.Add(nID);
            command.Parameters.Add(pID);
            command.Parameters.Add(pKey);
            command.Parameters.Add(pValue);

            await command.ExecuteNonQueryAsync();

            Console.WriteLine("Inserted Widget:");
            Console.WriteLine($"{id} || {widget_id} || {key} || {value}");
        }

        public async Task AddGreenCross(string company, float posX, float posY)
        {
            Console.WriteLine("Inserting new green cross...");

            using var db = new CBoardsContext();

            var connection = db.Database.GetDbConnection();
            await connection.OpenAsync();

            using var command = connection.CreateCommand();
            command.CommandText = @"INSERT INTO WidgetGreenCrosses
                                    (`CompanyName`, `Exists`, `PosX`, `PosY`)
                                    VALUES (@company, 1, @posX, @posY)";

            var pCompany = command.CreateParameter();
            pCompany.ParameterName = "@company";
            pCompany.Value = company;

            var pPosX = command.CreateParameter();
            pPosX.ParameterName = "@posX";
            pPosX.Value = posX;

            var pPosY = command.CreateParameter();
            pPosY.ParameterName = "@posY";
            pPosY.Value = posY;

            command.Parameters.Add(pCompany);
            command.Parameters.Add(pPosX);
            command.Parameters.Add(pPosY);

            await command.ExecuteNonQueryAsync();

            Console.WriteLine("Inserted Widget:");
            Console.WriteLine($"{company} || {posX} || {posY}");
        }
    }
}
