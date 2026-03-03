# Local vs Azure Database Testing Guide

## **LOCAL DEVELOPMENT** (SQLite)

### Start the API locally:
```powershell
cd C:\Users\felix\Desktop\C-BTH\connectitude-board\api
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet run
```
API will be at `http://localhost:5000`

### Test the endpoints:
```powershell
# Create a board layout
$body = '{"name":"TestBoard","companyName":"AcmeCo","widgets":[{"id":"w1","type":"chart","posX":0,"posY":0,"width":4,"height":3}]}'
Invoke-RestMethod -Method POST -Uri "http://localhost:5000/api/boardlayout" -ContentType "application/json" -Body $body | ConvertTo-Json -Depth 5

# Get all layouts
Invoke-RestMethod -Method GET -Uri "http://localhost:5000/api/boardlayout" | ConvertTo-Json -Depth 5

# Get specific layout
Invoke-RestMethod -Method GET -Uri "http://localhost:5000/api/boardlayout/TestBoard" | ConvertTo-Json -Depth 5
```

### Reset the local database:
```powershell
# Stop the API (Ctrl+C in the terminal, or in PowerShell:)
Stop-Process -Name dotnet -Force

# Delete the database
Remove-Item "C:\Users\felix\Desktop\C-BTH\connectitude-board\api\app.db" -Force

# Restart
dotnet run
# Fresh empty schema will be auto-created
```

---

## **DOCKER / PRODUCTION BUILD** (SQL Server)

### Build and test the Docker image locally:
```powershell
cd C:\Users\felix\Desktop\C-BTH\connectitude-board

# Clear Docker cache and rebuild
docker compose down
docker builder prune -af
docker compose up --build
```

Docker will:
- Build the .NET API with SQL Server (reads from prod env vars)
- Build the Angular frontend
- Run on `http://localhost:8080`

To stop: `Ctrl+C` in the terminal, or:
```powershell
docker compose down
```

---

## **AZURE DEPLOYMENT** (when ready)

### Prepare credentials:
Before deploying, set these in **Azure App Service → Configuration → Application Settings**:
```
ConnectionStrings__DatabaseConnection = Server=tcp:yourserver.database.windows.net,1433;Initial Catalog=ConnectitudeBoard;Persist Security Info=False;User ID=sqladmin@yourserver;Password=YourPassword123!;MultipleActiveResultSets=False;Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;
ASPNETCORE_ENVIRONMENT = Production
```

### Push to Azure:
```powershell
# Build and push Docker image to Azure Container Registry
az acr build --registry <acrname> --image connectitude-board:latest .

# Or use GitHub Actions to deploy (configured in the repo if it exists)
```

Once deployed, test at: `https://your-app-service.azurewebsites.net`

---

## **How It Works**

### Local (Development):
- **Database**: SQLite file (`app.db`)
- **Location**: `api/app.db`
- **Setup**: Auto-created on first `dotnet run` via `EnsureCreated()`
- **Connection String**: `Data Source=app.db` (from `appsettings.Development.json`)
- **Persistence**: Data survives restarts until `app.db` is deleted

### Docker / Azure (Production):
- **Database**: SQL Server (Azure SQL)
- **Setup**: Requires `ConnectionStrings__DatabaseConnection` env var pointing to Azure SQL
- **Connection String**: Full SQL Server connection string (from Azure App Service config)
- **Persistence**: Data persists in managed Azure SQL database

---

## **Quick Reference Card**

| Goal | Command |
|---|---|
| **Start API locally** | `cd api && $env:ASPNETCORE_ENVIRONMENT="Development" && dotnet run` |
| **Test GET endpoint** | `Invoke-RestMethod -Method GET -Uri http://localhost:5000/api/boardlayout` |
| **Docker build** | `cd connectitude-board && docker compose up --build` |
| **Docker stop** | `docker compose down` |
| **Reset local DB** | `Remove-Item api/app.db -Force && dotnet run` |
| **Check app.db exists** | `Get-Item api/app.db -Force` |

---

## **Key Changes Made**

1. **`.dockerignore`** — Removed `data/` so `CBoardsContext.cs` is included in Docker builds
2. **`Program.cs`** — Branches on `IsDevelopment()` → SQLite locally, SQL Server in prod; `EnsureCreated()` auto-creates schema
3. **`appsettings.Development.json`** — Added SQLite connection string
4. **`appsettings.json`** — Removed placeholder connection string
5. **`api/.env`** — Cleared invalid `ConnectionStrings__DatabaseConnection=Server` value
6. **`Properties/launchSettings.json`** — Created for local dev environment setup
7. **Models** — Navigation properties made nullable and marked `[JsonIgnore]` for clean API surface
8. **`BoardLayoutController.cs`** — NEW: Full CRUD for board layouts

---

## **Workflow**

1. **Start locally** with SQLite to verify code works
2. **Test endpoints** and confirm data persists
3. **Delete `app.db`** to verify reset behavior
4. **Docker build** to test SQL Server path
5. **Deploy to Azure** once SQL Server connection is configured

Same code, same models, same controllers — the API transparently switches DB providers based on environment.
