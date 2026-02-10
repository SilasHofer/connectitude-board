# Base image for production with .NET 10.0 runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
WORKDIR /app
EXPOSE 5000

# Build stage using SDK image
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src

# Copy project file and restore dependencies.
# Note: The build context is expected to be the repository root as per docker-compose.yml
COPY ["api/api.csproj", "api/"]
RUN dotnet restore "api/api.csproj"

# Copy the remaining source code
COPY ["api/", "api/"]
WORKDIR "/src/api"

# Build the project
RUN dotnet build "api.csproj" -c $BUILD_CONFIGURATION -o /app/build

# Publish the project
FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "api.csproj" -c $BUILD_CONFIGURATION -o /app/publish /p:UseAppHost=false

# Final runtime image
FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .

# Ensure the container runs as a non-root user (good practice, often default in newer images but explicit is good)
# However, for port 5000 it is fine.
# We will use the default user from the base image typically.

ENTRYPOINT ["dotnet", "api.dll"]
