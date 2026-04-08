# syntax=docker/dockerfile:1
#
# Combined single-container Dockerfile
# Used by: GitHub Actions CI (build-push.yml) and docker-compose.yml
#
# The CI workflow passes build-contexts: frontend=app, backend=api
# docker-compose uses additional_contexts to set the same mapping.

# ======================== Stage 1: Build Angular frontend ========================
FROM node:20-alpine AS frontend-build
WORKDIR /src

# Cache npm install by copying package files first
COPY --from=frontend package.json package-lock.json ./
RUN npm install

# Copy source and build
COPY --from=frontend src ./src
COPY --from=frontend angular.json tsconfig.json tsconfig.app.json tsconfig.spec.json ./
COPY --from=frontend public ./public

RUN npm run build -- --configuration production

# ======================== Stage 2: ASP.NET base runtime ========================
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
WORKDIR /app
EXPOSE 8080
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# ======================== Stage 3: Build .NET backend ========================
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG VERSION=1.0.0
WORKDIR /src

COPY --from=backend api.csproj ./api/
RUN dotnet restore ./api/api.csproj

COPY --from=backend . ./api/
WORKDIR /src/api
RUN dotnet build api.csproj -c Release -o /app/build /p:Version=${VERSION} --no-restore

# ======================== Stage 4: Publish .NET ========================
FROM build AS publish
ARG VERSION=1.0.0
RUN dotnet publish api.csproj -c Release -o /app/publish /p:Version=${VERSION} /p:UseAppHost=false

# ======================== Stage 5: Final image ========================
FROM base AS final
WORKDIR /app

# Copy published .NET API
COPY --from=publish /app/publish .

# Copy Angular build output into wwwroot (ASP.NET serves it as static files)
COPY --from=frontend-build /src/dist/frontend/browser ./wwwroot/

ENTRYPOINT ["dotnet", "api.dll"]

ARG API_KEY
ARG API_SECRET
ENV API_KEY=${API_KEY}
ENV API_SECRET=${API_SECRET}
