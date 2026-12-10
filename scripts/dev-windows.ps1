# Start Porobook locally on the Windows PC: Redis and Postgres (in WSL), the web app and
# the worker, each in its own window. Close a window to stop that part.
#
#   powershell -ExecutionPolicy Bypass -File scripts\dev-windows.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\dev-windows.ps1 -NoWorker
#   powershell -ExecutionPolicy Bypass -File scripts\dev-windows.ps1 -Fast
#   powershell -ExecutionPolicy Bypass -File scripts\dev-windows.ps1 -ProdDb
#
# Default is dev mode: code edits show up in the browser on save, but every page
# and API route compiles on first visit and responses carry dev overhead.
# -Fast builds the app the way production runs it (about 90 s) and serves that:
# pages answer in milliseconds, but edits need the web window closed and -Fast run again.
#
# Web: http://localhost:3000    Health: http://localhost:3000/api/health
#
# Database: by default the app uses a LOCAL Postgres 17 in WSL (port 5433, database
# porobook_dev), a copy of production taken on 2026-12-10. Nothing you do here touches
# porobook.com. -ProdDb uses the Neon database from apps/web/.env.local instead: that IS
# production, and it must already have every migration in packages/db/prisma/migrations.

param(
  [switch]$NoWorker,
  [switch]$Fast,
  [switch]$ProdDb,
  [string]$Distro = "Ubuntu-24.04"
)

$repo = Split-Path -Parent $PSScriptRoot
$node = Join-Path $env:USERPROFILE ".local\node22"
if (-not (Test-Path (Join-Path $node "node.exe"))) { throw "Portable Node 22 not found at $node" }
foreach ($f in "apps\web\.env.local", "apps\worker\.env") {
  if (-not (Test-Path (Join-Path $repo $f))) { throw "$f is missing. Copy it from the Mac first." }
}

function Test-Port([int]$Port) {
  $c = New-Object Net.Sockets.TcpClient
  try { $c.Connect("127.0.0.1", $Port); return $true } catch { return $false } finally { $c.Close() }
}

$localDb = "postgresql://porobook:porobook@localhost:5433/porobook_dev"
$dbEnv = if ($ProdDb) { "" } else { "`$env:DATABASE_URL = '$localDb'; `$env:DIRECT_URL = '$localDb'; " }

function Start-DevWindow([string]$Title, [string]$Command) {
  $full = "`$host.UI.RawUI.WindowTitle = '$Title'; `$env:PATH = '$node;' + `$env:PATH; ${dbEnv}Set-Location '$repo'; $Command"
  Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $full
}

# 1. Redis for the job queue (BullMQ). Runs in the foreground inside WSL so the distro stays up.
if (Test-Port 6379) {
  Write-Host "Redis already on localhost:6379"
} else {
  Start-Process wsl -ArgumentList "-d", $Distro, "--", "redis-server", "--save", '""', "--appendonly", "no" -WindowStyle Minimized
  foreach ($i in 1..20) { if (Test-Port 6379) { break }; Start-Sleep -Milliseconds 500 }
  if (-not (Test-Port 6379)) { throw "Redis did not come up on localhost:6379. Run 'wsl -d $Distro -- redis-server' to see why." }
  Write-Host "Redis started in WSL ($Distro)"
}

# 2. Local Postgres (skipped with -ProdDb). Redis above keeps the WSL distro running.
if ($ProdDb) {
  Write-Host "Using the PRODUCTION database from apps/web/.env.local" -ForegroundColor Yellow
} elseif (Test-Port 5433) {
  Write-Host "Postgres already on localhost:5433 (local database)"
} else {
  wsl -d $Distro -u root -- pg_ctlcluster 17 main start
  foreach ($i in 1..20) { if (Test-Port 5433) { break }; Start-Sleep -Milliseconds 500 }
  if (-not (Test-Port 5433)) { throw "Postgres did not come up on localhost:5433. Run 'wsl -d $Distro -u root -- pg_lsclusters' to see why." }
  Write-Host "Postgres started in WSL (local database)"
}

# 3. Web app
if (Test-Port 3000) {
  Write-Host "Something is already on localhost:3000, not starting the web app"
} else {
  if ($Fast) {
    Start-DevWindow "Porobook web (fast)" "pnpm --filter web build; if (`$LASTEXITCODE -eq 0) { pnpm --filter web start }"
    Write-Host "Building, then serving on http://localhost:3000 (about 90 s)"
  } else {
    # A production build leaves a .next folder the dev server cannot reuse.
    $next = Join-Path $repo "apps\web\.next"
    if (Test-Path (Join-Path $next "BUILD_ID")) { Remove-Item $next -Recurse -Force }
    Start-DevWindow "Porobook web" "pnpm --filter web dev"
    Write-Host "Web app starting: http://localhost:3000"
  }
}

# 4. Worker (reminders, follow-ups, cleanup of unpaid bookings)
if (-not $NoWorker) {
  Start-DevWindow "Porobook worker" "pnpm --filter worker dev"
  Write-Host "Worker starting"
}
