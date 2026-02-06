# ---------- Build stage ----------
FROM mcr.microsoft.com/dotnet/sdk:6.0 AS build
WORKDIR /app

COPY backend/ConnectitudeApp/*.csproj ./ConnectitudeApp/
RUN dotnet restore ./ConnectitudeApp/ConnectitudeApp.csproj

COPY backend/ConnectitudeApp ./ConnectitudeApp
WORKDIR /app/ConnectitudeApp

RUN dotnet publish -c Release -o /out

# ---------- Runtime stage ----------
FROM mcr.microsoft.com/dotnet/runtime:6.0
WORKDIR /app

# Copy published output
COPY --from=build /out ./

# app reads .env directly from disk
COPY backend/ConnectitudeApp/.env .env

# Run the console app
ENTRYPOINT ["dotnet", "ConnectitudeApp.dll"]
