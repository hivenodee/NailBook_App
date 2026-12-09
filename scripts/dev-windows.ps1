# Start Porobook locally on the Windows PC: Redis (in WSL), the web app and the worker,
# each in its own window. Close a window to stop that part.
#
#   powershell -ExecutionPolicy Bypass -File scripts\dev-windows.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\dev-windows.ps1 -NoWorker
#   powershell -ExecutionPolicy Bypass -File scripts\dev-windows.ps1 -Fast
#
# Default is dev mode: code edits show up in the browser on save, but every page
# and API route compiles on first visit and responses carry dev overhead.
# -Fast builds the app the way production runs it (about 90 s) and serves that:
# pages answer in milliseconds, but edits need the web window closed and -Fast run again.
#
# Web: http://localhost:3000    Health: http://localhost:3000/api/health
#
# apps/web/.env.local and apps/worker/.env point at the SAME Neon database as
# production. Anything you create here is real data on porobook.com.

param(
  [switch]$NoWorker,
  [switch]$Fast,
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

function Start-DevWindow([string]$Title, [string]$Command) {
  $full = "`$host.UI.RawUI.WindowTitle = '$Title'; `$env:PATH = '$node;' + `$env:PATH; Set-Location '$repo'; $Command"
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

# 2. Web app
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

# 3. Worker (reminders, follow-ups, cleanup of unpaid bookings)
if (-not $NoWorker) {
  Start-DevWindow "Porobook worker" "pnpm --filter worker dev"
  Write-Host "Worker starting"
}
