Write-Host "Starting Connectitude Board..." -ForegroundColor Green
Write-Host ""
Write-Host "Backend: http://localhost:5000" -ForegroundColor Cyan
Write-Host "Frontend: http://localhost:4200" -ForegroundColor Cyan
Write-Host ""
Write-Host "Press Ctrl+C to stop both services" -ForegroundColor Yellow
Write-Host ""

# Get the directory where this script is located
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# Start background jobs with correct paths
$backend = Start-Job -ScriptBlock { param($dir) cd "$dir\api"; dotnet run } -ArgumentList $scriptDir
$frontend = Start-Job -ScriptBlock { param($dir) cd "$dir\app"; npm start } -ArgumentList $scriptDir

$jobs = @($backend, $frontend)

try {
    # Stream output from jobs - Ctrl+C will be caught in finally
    while ($jobs | Where-Object { $_.State -eq "Running" }) {
        $jobs | Receive-Job 2>&1 -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 100
    }
}
catch {
    # Ctrl+C caught here
}
finally {
    Write-Host "`nStopping services..." -ForegroundColor Yellow
    
    # Forcefully kill all child processes
    $jobs | ForEach-Object {
        $_.ChildJobs | ForEach-Object {
            Get-Process -Id $_.Id -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
        }
    }
    
    # Remove jobs
    $jobs | Stop-Job -Force -ErrorAction SilentlyContinue
    $jobs | Remove-Job -Force -ErrorAction SilentlyContinue
    
    Write-Host "Stopped." -ForegroundColor Green
}
