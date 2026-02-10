# ---------- Build stage ----------
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /app

COPY api/*.csproj ./api/
RUN dotnet restore ./api/api.csproj

COPY api ./api
WORKDIR /app/api

RUN dotnet publish -c Release -o /out

# ---------- Runtime stage ----------
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS production
WORKDIR /app

# Copy published output
COPY --from=build /out ./

# Expose the port
EXPOSE 5000

# Run the web app
ENTRYPOINT ["dotnet", "api.dll"]