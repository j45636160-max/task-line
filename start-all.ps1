param(
  [string]$Root = (Split-Path -Parent $MyInvocation.MyCommand.Path)
)

$backendPath = Join-Path $Root "backend"
$frontendPath = Join-Path $Root "frontend"

function Assert-Command($name) {
  if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
    Write-Error "No se encontro '$name' en PATH."
    exit 1
  }
}

if (-not (Test-Path $backendPath)) {
  Write-Error "No se encontro la carpeta 'backend' en $Root"
  exit 1
}

if (-not (Test-Path $frontendPath)) {
  Write-Error "No se encontro la carpeta 'frontend' en $Root"
  exit 1
}

Assert-Command "node"
Assert-Command "npm"

$backendAlreadyRunning = $false
try {
  $response = Invoke-WebRequest -Uri "http://127.0.0.1:3001/api/test" -UseBasicParsing -TimeoutSec 2
  $backendAlreadyRunning = $response.StatusCode -eq 200
} catch {
  $backendAlreadyRunning = $false
}

if ($backendAlreadyRunning) {
  $backendUpdated = $false
  try {
    $health = Invoke-WebRequest -Uri "http://127.0.0.1:3001/api/auth/teachers" -UseBasicParsing -TimeoutSec 2
    $backendUpdated = $health.StatusCode -eq 200
  } catch {
    $backendUpdated = $false
  }

  if ($backendUpdated) {
    Write-Host "Backend ya activo y actualizado en http://127.0.0.1:3001. No se inicia una segunda instancia."
  } else {
    Write-Warning "Hay un backend activo en 3001 pero parece desactualizado (faltan rutas nuevas)."
    Write-Warning "Cierra el proceso Node del puerto 3001 y vuelve a ejecutar start-all.ps1."
    exit 1
  }
} else {
  Start-Process -FilePath "cmd.exe" -ArgumentList "/k", "cd /d `"$backendPath`" && npm run dev"
}

Start-Process -FilePath "cmd.exe" -ArgumentList "/k", "cd /d `"$frontendPath`" && npm run dev"

Write-Host "Iniciado: backend y frontend en dos ventanas separadas."
