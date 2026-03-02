Write-Host "========================================="
Write-Host "  Project Setup & Launcher"
Write-Host "========================================="
Write-Host ""

# ---- Function: Ask Yes/No ----
function Ask-YesNo($message) {
    $response = Read-Host "$message (y/n)"
    return $response -match "^[Yy]$"
}

# ---- Check if Docker exists ----
$docker = Get-Command docker -ErrorAction SilentlyContinue

if (-not $docker) {
    Write-Host "Docker is not installed." -ForegroundColor Yellow

    if (Ask-YesNo "Would you like to install Docker Desktop now?") {

        Write-Host "Opening Docker Desktop download page..."
        Start-Process "https://www.docker.com/products/docker-desktop/"

        Write-Host ""
        Write-Host "After installing Docker Desktop:"
        Write-Host "1. Restart your computer if asked."
        Write-Host "2. Start Docker Desktop."
        Write-Host "3. Re-run this script."
        exit
    }
    else {
        Write-Host "Docker is required to run this project." -ForegroundColor Red
        exit 1
    }
}

# ---- Check if Docker daemon is running ----
try {
    docker info | Out-Null
}
catch {
    Write-Host "Docker is installed but not running." -ForegroundColor Yellow
    Write-Host "Please start Docker Desktop and wait until it says 'Docker is running'."
    exit 1
}

Write-Host "Docker is installed and running." -ForegroundColor Green
Write-Host ""

# ---- Stop old containers ----
Write-Host "Stopping old containers..."
docker compose down

# ---- Build and start ----
Write-Host "Building and starting project..."
docker compose up --build -d

Write-Host ""
Write-Host "========================================="
Write-Host "Project is running!"
Write-Host "=========================================" -ForegroundColor Green