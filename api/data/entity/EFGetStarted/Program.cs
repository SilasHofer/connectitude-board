using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using CBoards.Data;
using ManageDatabase;

namespace EFGetStarted
{
    class Program
    {
        static async Task Main()
        {
            Console.WriteLine("Green cross:");

            var manager = new DatabaseManager();

            await manager.AddGreenCrossEntry(new DateTime(2026, 2, 19), 3, "Fabriken sprängdes.");


        }
    }
}

