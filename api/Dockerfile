# ---------- Build stage ----------
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /app

COPY api/*.csproj ./api/
RUN dotnet restore ./api/api.csproj

COPY api ./api
WORKDIR /app/api

RUN dotnet publish -c Release -o /out

# ---------- Runtime stage ----------
FROM mcr.microsoft.com/dotnet/runtime:10.0 AS production
WORKDIR /app

# Copy published output
COPY --from=build /out ./

# app reads .env directly from disk
COPY api/.env .env

# Run the console app
ENTRYPOINT ["dotnet", "api.dll"]
