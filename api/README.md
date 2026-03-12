# Connectitude Board Backend API

A .NET 10.0 ASP.NET Core Web API that serves as the backend for the Connectitude Board dashboard application. It interfaces with the Connectitude IIoT Platform API to retrieve industrial machine data, production metrics, and other operational data, while also serving the Angular frontend application.

## Features

- **RESTful API Endpoints**: Provides endpoints for fetching machine data, production metrics, costs, quality indicators, and delivery information
- **Connectitude Integration**: Authenticates and communicates with Connectitude Cloud API (<a href="https://portal.connectitude.com/api/v1" target="_blank">https://portal.connectitude.com/api/v1</a>)
- **Data Processing**: Calculates and aggregates industrial metrics from raw API data
- **Frontend Serving**: Serves the Angular dashboard application with SPA fallback routing
- **Database Integration**: Uses Entity Framework Core with SQL Server for storing dashboard layouts and widget configurations
- **Health Checks**: Includes health check endpoints for monitoring
- **Azure Deployment Ready**: Configured for deployment to Azure App Services

## Tech Stack

- **Framework**: ASP.NET Core 10.0
- **Database**: Entity Framework Core with SQL Server (supports SQLite and MySQL)
- **HTTP Client**: For external API communication
- **Environment**: DotNetEnv for configuration management
- **Deployment**: Azure App Services hosting startup

## API Endpoints

| Endpoint | Method | Description | Parameters |
|----------|--------|-------------|------------|
| `/api/machines` | GET | Fetch all machines from Connectitude | None |
| `/api/producedunits` | GET | Get produced units for a specific machine | `nodeid` (query param) |
| `/api/cost` | GET | Get cost-related metrics | `nodeid` (query param) |
| `/api/quality` | GET | Get quality indicators | `nodeid` (query param) |
| `/api/delivery` | GET | Get delivery metrics | `nodeid` (query param) |
| `/api/health` | GET | Health check endpoint | None |

## Project Structure

```
api/
├── Controllers/              # API endpoint controllers
│   ├── MachinesController.cs
│   ├── ProducedUnitsController.cs
│   ├── CostController.cs
│   ├── QualityController.cs
│   └── DeliveryController.cs
├── Services/                 # Business logic services
│   ├── ConnectitudeApiService.cs  # Handles Connectitude API communication
│   └── CalculationService.cs # Data processing and calculations
├── Data/                     # Entity Framework context
│   └── CBoardsContext.cs
├── Models/                     # Entity Framework for Models
│   └── CBoardsContext.cs
├── Migrations/                # Entity Framework for migrations
├── tests/                    # Unit tests
├── appsettings.json          # Application configuration
├── Program.cs                # Application entry point
├── api.csproj                # Project file
├── .env.example              # Environment variables template
└── README.md                 # This file
```

## Prerequisites

- .NET SDK 10.0 or later
- SQL Server
- Connectitude API credentials (API key and secret)

## Setup Instructions

### 1. Environment Configuration
```powershell
cd api
cp .env.example .env
```

Contains logging levels and connection strings. The database connection string can be overridden with the `DATABASE_CONNECTION` environment variable.

### Environment Variables

- `API_KEY`: Connectitude API key
- `API_SECRET`: Connectitude API secret
- `DATABASE_CONNECTION`: Database connection string
- `API_BASE_URL`: Connectitude API base URL (optional, defaults to production)

### 2. Install Dependencies

```powershell
cd api
dotnet restore
```

### 3. Database Setup (SQL LocalDB + EF Migrations)

#### 3.1. Create and start a SQL LocalDB instance

```powershell
sqllocaldb create connectitude
sqllocaldb start connectitude
sqllocaldb info connectitude
```


#### 3.2. Run Entity Framework migrations

From the root directory:

```powershell
cd api
dotnet ef migrations add [migration_version]
dotnet ef database update
```

Example:

```powershell
dotnet ef migrations add AddWidgetIndexes
dotnet ef database update
```

> If `dotnet ef` is missing, install it once:
> `dotnet tool install --global dotnet-ef`

### 4. Run the API

```powershell
cd api
dotnet watch run
```

The API will be available at <a href="https://localhost:5001" target="_blank">https://localhost:5001</a> (HTTPS) and <a href="http://localhost:500" target="_blank">http://localhost:5000</a> (HTTP).


### 4. Run the application

```powershell
cd app
npm install
npm run start
```

The API will be available at <a href="http://localhost:4200" target="_blank">http://localhost:4200</a>.




## Services

### ConnectitudeApiService

Handles all communication with the Connectitude API:
- Authenticates requests with API key and secret
- Fetches machine data, tags, and time-series values
- Provides helper methods for tag ID resolution

### CalculationService

Processes raw API data into meaningful metrics:
- Calculates produced units from value series
- Aggregates waste and quality data
- Handles date-based grouping and summation

## Database Schema

The application includes entities for dashboard management:
- `BoardLayout`: Dashboard configurations
- `Widget`: Individual dashboard widgets
- `WidgetInput`: Widget input configurations
- `Standup`: Standup meeting data
- `User`: User management
- `LogEntry`: Activity logs

## Testing

Unit tests are located in the `tests/` directory. Run tests with:

```powershell
dotnet test
```

## Deployment

### Azure App Services

The application is configured for Azure deployment:
- Uses `Microsoft.AspNetCore.AzureAppServices.HostingStartup`
- Environment variables should be configured in Azure App Service settings
- Database connection string should be set in Azure configuration

### Docker

A Dockerfile is available in the root directory for containerized deployment.

## Troubleshooting

**Database Connection Issues**:
- Ensure `DATABASE_CONNECTION` environment variable is set
- For development, use SQLite connection string
- Check database server connectivity

**Connectitude API Errors**:
- Verify `API_KEY` and `API_SECRET` are correct
- Check API_BASE_URL if using a different environment
- Ensure network connectivity to Connectitude services

**Build Errors**:
- Run `dotnet restore` to ensure all packages are installed
- Check .NET SDK version with `dotnet --version`

## Contributing

1. Follow the existing code structure and naming conventions
2. Add unit tests for new functionality
3. Update this README for any new endpoints or features
4. Ensure environment variables are properly documented

