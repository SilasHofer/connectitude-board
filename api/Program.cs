﻿using System;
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
            // Try to get config from Environment Variables (Docker)
            var apiKey = Environment.GetEnvironmentVariable("API_KEY");
            var apiSecret = Environment.GetEnvironmentVariable("API_SECRET");

            // Fallback to .env file if env vars are not present
            if (string.IsNullOrEmpty(apiKey) || string.IsNullOrEmpty(apiSecret))
            {
                var envPath = ".env";
                if (File.Exists(envPath))
                {
                    var credentials = ReadEnvFile(envPath);
                    if (string.IsNullOrEmpty(apiKey) && credentials.ContainsKey("API_KEY")) apiKey = credentials["API_KEY"];
                    if (string.IsNullOrEmpty(apiSecret) && credentials.ContainsKey("API_SECRET")) apiSecret = credentials["API_SECRET"];
                }
            }

            if (string.IsNullOrEmpty(apiKey) || string.IsNullOrEmpty(apiSecret))
            {
                Console.WriteLine("Error: API_KEY or API_SECRET not found in environment variables or .env file");
                return;
            }

            Console.WriteLine("=== Connectitude API Client ===");
            Console.WriteLine("Press 1 to fetch machines, Ctrl+C to exit\n");

            // Interactive loop
            while (true)
            {
                // check if we have a console to read from
                if (Console.IsInputRedirected) {
                     // In Docker/Background: Keep alive
                     await Task.Delay(10000);
                     continue;
                }

                Console.Write("> ");
                var input = Console.ReadLine();

                if (input == "1")
                {
                    await FetchMachines(apiKey, apiSecret);
                    Console.WriteLine();
                }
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
