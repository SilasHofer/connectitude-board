// using System;
// using System.Globalization;
// using System.Threading.Tasks;
// using ManageDatabase;

// namespace EFGetStarted
// {
//     class Program
//     {
//         static async Task Main()
//         {
//             var manager = new DatabaseManager();
//             bool running = true;

//             while (running)
//             {
//                 Console.WriteLine("\n==== Database Manager ====");
//                 Console.WriteLine("1: Select Information");
//                 Console.WriteLine("2: Add GreenCross Entry");
//                 Console.WriteLine("3: Add BoardLayout");
//                 Console.WriteLine("4: Add Widget");
//                 Console.WriteLine("5: Update Widget");
//                 Console.WriteLine("6: Add Widget Input");
//                 Console.WriteLine("7: Add Green Cross");
//                 Console.WriteLine("8: Add Company");
//                 Console.WriteLine("0: Exit");
//                 Console.Write("Select command: ");

//                 var input = Console.ReadLine();

//                 try
//                 {
//                     switch (input)
//                     {
//                         case "1":
//                             Console.Write("Table name: ");
//                             var tableName = Console.ReadLine();

//                             var result = await manager.SelectInformation(tableName);

//                             foreach (var row in result)
//                             {
//                                 foreach (var col in row)
//                                 {
//                                     Console.Write($"{col.Key}: {col.Value} | ");
//                                 }
//                                 Console.WriteLine();
//                             }
//                             break;

//                         case "2":
//                             Console.Write("Date (yyyy-MM-dd): ");
//                             var dateInput = Console.ReadLine();
//                             var date = DateTime.ParseExact(dateInput, "yyyy-MM-dd", CultureInfo.InvariantCulture);

//                             Console.Write("Safety (1=Green, 2=Yellow, 3=Red): ");
//                             var safety = int.Parse(Console.ReadLine());

//                             Console.Write("Description: ");
//                             var description = Console.ReadLine();

//                             await manager.AddGreenCrossEntry(date, safety, description);
//                             break;

//                         case "3":
//                             Console.Write("BoardLayout name: ");
//                             var layoutName = Console.ReadLine();

//                             Console.Write("Company name: ");
//                             var lCompany = Console.ReadLine();

//                             await manager.AddBoardLayout(layoutName, lCompany);
//                             break;

//                         case "4":
//                             Console.Write("Widget ID (name): ");
//                             var widgetId = Console.ReadLine();

//                             Console.Write("BoardLayout name: ");
//                             var boardLayoutName = Console.ReadLine();

//                             Console.Write("type: ");
//                             var type = Console.ReadLine();

//                             Console.Write("PosX: ");
//                             var posX = float.Parse(Console.ReadLine());

//                             Console.Write("PosY: ");
//                             var posY = float.Parse(Console.ReadLine());

//                             Console.Write("Width: ");
//                             var width = float.Parse(Console.ReadLine());

//                             Console.Write("Height: ");
//                             var height = float.Parse(Console.ReadLine());

//                             await manager.AddWidget(widgetId, boardLayoutName, type, posX, posY, width, height);
//                             break;

//                         case "5":
//                             Console.Write("Widget ID (name): ");
//                             var updateId = Console.ReadLine();

//                             Console.Write("PosX: ");
//                             var updatePosX = float.Parse(Console.ReadLine());

//                             Console.Write("PosY: ");
//                             var updatePosY = float.Parse(Console.ReadLine());

//                             Console.Write("Width: ");
//                             var updateWidth = float.Parse(Console.ReadLine());

//                             Console.Write("Height: ");
//                             var updateHeight = float.Parse(Console.ReadLine());

//                             await manager.UpdateWidget(updateId, updatePosX, updatePosY, updateWidth, updateHeight);
//                             break;

//                         case "6":
//                             Console.Write("ID (name): ");
//                             var nId = Console.ReadLine();

//                             Console.Write("Widget ID (name): ");
//                             var wId = Console.ReadLine();

//                             Console.Write("Key: ");
//                             var key = Console.ReadLine();

//                             Console.Write("Value: ");
//                             var value = Console.ReadLine();

//                             await manager.AddWidgetInput(nId, wId, key, value);
//                             break;

//                         case "7":
//                             Console.Write("Company: ");
//                             var company = Console.ReadLine();

//                             Console.Write("posX: ");
//                             var cPosX = float.Parse(Console.ReadLine());

//                             Console.Write("posY: ");
//                             var cPosY = float.Parse(Console.ReadLine());

//                             await manager.AddGreenCross(company, cPosX, cPosY);
//                             break;

//                         case "8":
//                             Console.Write("Company: ");
//                             var cCompany = Console.ReadLine();

//                             await manager.AddCompany(cCompany);
//                             break;

//                         case "0":
//                             running = false;
//                             break;

//                         default:
//                             Console.WriteLine("Invalid option.");
//                             break;
//                     }
//                 }
//                 catch (Exception ex)
//                 {
//                     Console.WriteLine($"Error: {ex.Message}");
//                 }
//             }

//             Console.WriteLine("Program exited.");
//         }
//     }
// }