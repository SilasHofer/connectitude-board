using Microsoft.Data.SqlClient;
using System;
using System.Threading.Tasks;
using APIConnect;
using System.IO;
using System.Data.SqlTypes;
using Microsoft.VisualBasic;

using MySql.Data.MySqlClient;

namespace Widgets
{
    public class ManageWidgets
    {
        static async Task<MySqlConnection> ConnectToDB()
        {
            try
            {
                var envPath = ".env";
                if (!File.Exists(envPath))
                {
                    throw new ArgumentException($"Error: .env file not found at {Path.GetFullPath(envPath)}");
                }

                var credentials = ConnectitudeApiClient.ReadEnvFile(envPath);

                if (!credentials.ContainsKey("DB_HOST") ||
                !credentials.ContainsKey("DB_USER") ||
                !credentials.ContainsKey("DB_PASSWORD") ||
                !credentials.ContainsKey("DB_NAME"))
                {
                    throw new ArgumentException("Error: API_KEY or API_SECRET not found in .env file");
                }

                var dbHost = credentials["DB_HOST"];
                var dbPort = credentials["DB_PORT"];
                var dbRootPassword = credentials["DB_ROOT_PASSWORD"];
                var dbName = credentials["DB_NAME"];
                var dbUser = credentials["DB_USER"];
                var dbPassword = credentials["DB_PASSWORD"];

                var builder = new MySqlConnectionStringBuilder
                {
                    Server = dbHost,
                    Port = uint.Parse(dbPort),
                    UserID = dbUser,
                    Password = dbPassword,
                    Database = dbName,
                };

                var connection = new MySqlConnection(builder.ConnectionString);

                return connection;
            }
            catch(Exception e)
            {
                Console.WriteLine(e);
                throw;
            }
        }

        static async void CreateBoardLayout(string name)
        {

        }

        static async Task CreateWidget(string type, string preset, string boardLayoutName = null)
        {
            await using var connection = await ConnectToDB();

            await connection.OpenAsync();

            string sql = "SELECT * FROM widget";

            // if (boardLayoutName == null)
            // {
            //     string boardName = type + "_board";
            //     string layoutSQL = $"INSERT INTO board_layout (`name`) VALUES ({boardName})";
            // }

            await using var command = new MySqlCommand(sql, connection);
            await using var reader = await command.ExecuteReaderAsync();

            Console.WriteLine("==========================");
            while (await reader.ReadAsync())
            {
                for (int i = 0; i < reader.FieldCount; i++)
                {
                    Console.Write($"{reader.GetName(i)}={reader.GetValue(i)}\t");
                }
                Console.WriteLine();
            }
            Console.WriteLine("\n==========================");
        }

        static async Task Main(string[] args)
        {
            await CreateWidget("type", "preset");
        }
    }
}

