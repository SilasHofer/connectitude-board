# Just Run Once Setup

## Windows
```powershell
dotnet run
```

## Linux
```bash
dotnet run
```


# Backend Setup Instructions

Quick setup guide to get the Connectitude backend running.

---

## Prerequisites

Install .NET SDK 6.0 or later:
- Download: https://dotnet.microsoft.com/download
- Or via Chocolatey: `choco install dotnet-sdk`

Check installation:
```powershell
dotnet --version
```

---

## Installation Steps

### 1. Navigate to the backend folder
```powershell
cd C:\Users\felix\Desktop\C-BTH\connectitude-board\backend\ConnectitudeApp
```

### 2. Configure your API credentials

Create or edit `.env` file in the `ConnectitudeApp` folder:
```env
API-KEY: your-api-key-here
API-SECRET: your-api-secret-here
```

### 3. Restore dependencies (if needed)
```powershell
dotnet restore
```

### 4. Run the application
```powershell
dotnet run
```

---

## Alternative: Build and Run Executable

```powershell
# Build
dotnet build

# Run
.\bin\Debug\net6.0\ConnectitudeApp.exe
```

---

## Troubleshooting

**Issue:** `.env` file not found  
**Fix:** Ensure `.env` is in the `ConnectitudeApp` folder

**Issue:** HTTP 401 Unauthorized  
**Fix:** Verify your API credentials are correct in `.env`

**Issue:** `dotnet` command not found  
**Fix:** Install .NET SDK from the link above and restart your terminal
