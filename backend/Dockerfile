# ---------- Build stage ----------
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /app

COPY ConnectitudeApp/*.csproj ./ConnectitudeApp/
RUN dotnet restore ./ConnectitudeApp/ConnectitudeApp.csproj

COPY ConnectitudeApp ./ConnectitudeApp
WORKDIR /app/ConnectitudeApp

RUN dotnet publish -c Release -o /out

# ---------- Runtime stage ----------
FROM mcr.microsoft.com/dotnet/runtime:10.0 AS production
WORKDIR /app

# Copy published output
COPY --from=build /out ./

# app reads .env directly from disk
COPY ConnectitudeApp/.env .env

# Run the console app
ENTRYPOINT ["dotnet", "ConnectitudeApp.dll"]
