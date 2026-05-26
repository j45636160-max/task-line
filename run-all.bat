@echo off
setlocal
set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"
set "FRONTEND=%ROOT%frontend"

if not exist "%BACKEND%\package.json" (
  echo [ERROR] No se encontro backend\package.json
  pause
  exit /b 1
)

if not exist "%FRONTEND%\package.json" (
  echo [ERROR] No se encontro frontend\package.json
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm no esta instalado o no esta en PATH.
  pause
  exit /b 1
)

set "API_STATUS=0"
for /f %%S in ('powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3001/api/test -TimeoutSec 2).StatusCode } catch { 0 }"') do set "API_STATUS=%%S"

if "%API_STATUS%"=="200" (
  echo [INFO] Backend ya activo en http://127.0.0.1:3001. No se inicia una segunda instancia.
) else (
  start "Sync Lab Backend" cmd /k "cd /d ""%BACKEND%"" && npm run dev"
)

start "Sync Lab Frontend" cmd /k "cd /d ""%FRONTEND%"" && npm run dev"

echo Se abrieron dos ventanas: backend y frontend.
echo.
echo Backend test:  http://127.0.0.1:3001/api/test
echo Frontend:      http://localhost:5173
pause
endlocal
