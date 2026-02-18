using System;
using System.Linq;
using Microsoft.EntityFrameworkCore;
using CBoards.Data;
using ManageDatabase;

namespace EFGetStarted;

public static class DatabaseSetup
{
    public static async Task Run()
    {
        // using var db = new CBoardsContext();
        // Console.WriteLine($"Database created at: {db.DbPath}");

        Console.WriteLine("Standups:");

        var manager = new DatabaseManager();

        var standups = await manager.SelectInformation("BoardLayouts");

        foreach (var row in standups)
        {
            foreach (var kv in row)
            {
                Console.WriteLine($"{kv.Key}: {kv.Value}");
            }
            Console.WriteLine("---");
        }
    }
}
