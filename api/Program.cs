using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;

class ConnectitudeApiClient
{
    private static readonly HttpClient client = new HttpClient();
    private const string BaseUrl = "https://portal.connectitude.com/api/v1";

    static async Task Main(string[] args)
    {
        try
        {
            var apiKey = Environment.GetEnvironmentVariable("API_KEY");
            var apiSecret = Environment.GetEnvironmentVariable("API_SECRET");

            if (string.IsNullOrEmpty(apiKey) || string.IsNullOrEmpty(apiSecret))
            {
                var envPath = ".env";
                if (!File.Exists(envPath))
                {
                    Console.WriteLine($"Error: API_KEY and API_SECRET environment variables not set, and .env file not found at {Path.GetFullPath(envPath)}");
                    return;
                }

                var credentials = ReadEnvFile(envPath);

                if (!credentials.ContainsKey("API_KEY") || !credentials.ContainsKey("API_SECRET"))
                {
                    Console.WriteLine("Error: API_KEY or API_SECRET not found in .env file");
                    return;
                }

                apiKey = credentials["API_KEY"];
                apiSecret = credentials["API_SECRET"];
            }

            Console.WriteLine("=== Connectitude API Client ===");
            Console.WriteLine("Type '1' to fetch machines, 'Exit' to exit\n");

            // Interactive loop
            while (true)
            {
                Console.Write("> ");
                var input = (Console.ReadLine() ?? "").ToLower();
                
                switch (input)
                {
                    case "1":
                        await FetchMachines(apiKey, apiSecret);
                        Console.WriteLine();
                        break;
                    case "exit":
                        Console.WriteLine("Good Bye!");
                        break;
                }
                
                if (input == "exit")
                    break;  
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error: {ex.Message}");
        }
    }

    static Dictionary<string, string> ReadEnvFile(string filePath)
    {
        var credentials = new Dictionary<string, string>();
        var lines = File.ReadAllLines(filePath);

        foreach (var line in lines)
        {
            if (string.IsNullOrWhiteSpace(line) || line.StartsWith("#"))
                continue;

            var parts = line.Split(new[] { ':' }, 2, StringSplitOptions.None);
            if (parts.Length == 2)
            {
                var key = parts[0].Trim();
                var value = parts[1].Trim();
                credentials[key] = value;
            }
        }

        return credentials;
    }

    static async Task FetchMachines(string apiKey, string apiSecret)
    {
        try
        {
            var request = new HttpRequestMessage(HttpMethod.Get, $"{BaseUrl}/machines");
            request.Headers.Add("apikey", apiKey);
            request.Headers.Add("apisecret", apiSecret);

            var response = await client.SendAsync(request);

            if (!response.IsSuccessStatusCode)
            {
                Console.WriteLine($"Error: HTTP {response.StatusCode}");
                return;
            }

            var content = await response.Content.ReadAsStringAsync();
            using (JsonDocument doc = JsonDocument.Parse(content))
            {
                var options = new JsonSerializerOptions { WriteIndented = true };
                Console.WriteLine(JsonSerializer.Serialize(doc.RootElement, options));
            }
        }
        catch (HttpRequestException ex)
        {
            Console.WriteLine($"Error: {ex.Message}");
        }
    }
}
