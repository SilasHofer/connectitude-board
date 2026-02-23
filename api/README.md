# Connectitude Board Backend API

A .NET 10.0 ASP.NET Core Web API that serves as the backend for the Connectitude Board dashboard application. It interfaces with the Connectitude IIoT Platform API to retrieve industrial machine data, production metrics, and other operational data, while also serving the Angular frontend application.

## Features

- **RESTful API Endpoints**: Provides endpoints for fetching machine data, production metrics, costs, quality indicators, and delivery information
- **Connectitude Integration**: Authenticates and communicates with Connectitude Cloud API (`https://portal.connectitude.com/api/v1`)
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
│   └── CalculationService.cs      # Data processing and calculations
├── Data/                     # Entity Framework context and models
│   └── CBoardsContext.cs
├── tests/                    # Unit tests
├── appsettings.json          # Application configuration
├── Program.cs                # Application entry point
├── api.csproj               # Project file
├── .env.example             # Environment variables template
└── README.md                # This file
```

## Prerequisites

- .NET SDK 10.0 or later
- SQL Server (or SQLite/MySQL for development)
- Connectitude API credentials (API key and secret)

## Setup Instructions

### 1. Environment Configuration

Create a `.env` file in the `api` folder with the following variables:

```env
API_KEY=your-connectitude-api-key
API_SECRET=your-connectitude-api-secret
DATABASE_CONNECTION=your-database-connection-string
API_BASE_URL=https://portal.connectitude.com/api/v1
```

For development, you can use SQLite:
```env
DATABASE_CONNECTION=Data Source=cboard.db
```

### 2. Install Dependencies

```powershell
cd api
dotnet restore
```

### 3. Database Setup

The application uses Entity Framework Core. To create and apply migrations:

```powershell
# Navigate to the EF project
cd data/entity/EFGetStarted

# Create migration (if needed)
dotnet ef migrations add InitialCreate

# Update database
dotnet ef database update
```

### 4. Run the Application

```powershell
cd api
dotnet run
```

The API will be available at `https://localhost:5001` (HTTPS) and `http://localhost:5000` (HTTP).

## Configuration

### appsettings.json

Contains logging levels and connection strings. The database connection string can be overridden with the `DATABASE_CONNECTION` environment variable.

### Environment Variables

- `API_KEY`: Connectitude API key
- `API_SECRET`: Connectitude API secret
- `DATABASE_CONNECTION`: Database connection string
- `API_BASE_URL`: Connectitude API base URL (optional, defaults to production)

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

