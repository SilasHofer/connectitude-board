# Backend

C# .NET application that interfaces with the Connectitude IIoT Platform API to retrieve machine data, production values, events, and other industrial metrics.

## What It Does

- Connects to Connectitude Cloud API (`https://portal.connectitude.com/api/v1`)
- Authenticates using API key and secret stored in `.env` file
- Fetches machine data, tags, values, events, and aggregates
- Outputs formatted JSON data to console

## Current Features

- ✅ Read API credentials from `.env`
- ✅ Fetch list of machines
- ✅ Pretty-print JSON responses
- ✅ Error handling for HTTP requests

## Tech Stack

- C# .NET 6.0+
- `System.Net.Http` for API calls
- `System.Text.Json` for JSON parsing

## Quick Start

See [backendSetup.md](backendSetup.md) for installation instructions.

```powershell
cd ConnectitudeApp
dotnet run
```

## Project Structure

```
backend/
├── ConnectitudeApp/
│   ├── Program.cs          # Main application code
│   ├── .env                # API credentials (not in git)
│   └── ConnectitudeApp.csproj
├── backendSetup.md         # Setup instructions
└── README.md               # This file
```

## API Endpoints Used

| Endpoint             | Purpose |
|----------------------|---------|
| `/api/v1/machines`   | Fetch all machines |
| `/api/v1/tags`       | Fetch machine tags |
| `/api/v1/values`     | Read/write tag values |
| `/api/v1/events`     | Fetch events (alarms, stops) |

Full API documentation: [LocalDocs/Connectitude_API_Documentation.md](../../LocalDocs/Connectitude_API_Documentation.md)

## Extending

To add more API endpoints, create new methods in `Program.cs`:

```csharp
static async Task FetchTags(string apiKey, string apiSecret, int nodeId)
{
    var request = new HttpRequestMessage(HttpMethod.Get, 
        $"{BaseUrl}/tags?nodeId={nodeId}");
    request.Headers.Add("apikey", apiKey);
    request.Headers.Add("apisecret", apiSecret);
    
    var response = await client.SendAsync(request);
    var content = await response.Content.ReadAsStringAsync();
    Console.WriteLine(content);
}
```

## Next Steps

- [ ] Add database for data persistence
- [ ] Implement caching layer?
- [ ] Implement frontend
- [ ] Unit tests
