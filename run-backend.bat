@echo off
setlocal
setlocal EnableDelayedExpansion
set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"

if not exist "%BACKEND%\index.js" (
  echo [ERROR] No se encontro backend\index.js
  pause
  exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js no esta instalado o no esta en PATH.
  pause
  exit /b 1
)

set "API_STATUS=0"
for /f %%S in ('powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3001/api/test -TimeoutSec 2).StatusCode } catch { 0 }"') do set "API_STATUS=%%S"
if "%API_STATUS%"=="200" (
  set "TEACHERS_STATUS=0"
  for /f %%S in ('powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3001/api/auth/teachers -TimeoutSec 2).StatusCode } catch { 0 }"') do set "TEACHERS_STATUS=%%S"

  if "!TEACHERS_STATUS!"=="200" (
    echo [INFO] El backend ya esta activo y actualizado en http://127.0.0.1:3001
    pause
    endlocal & exit /b 0
  )

  echo [WARN] Hay un backend activo en 3001, pero parece desactualizado ^(faltan rutas nuevas^).
  set "PID3001="
  for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":3001" ^| findstr "LISTENING"') do (
    if not defined PID3001 set "PID3001=%%P"
  )

  if defined PID3001 (
    echo [INFO] Intentando cerrar proceso antiguo ^(PID !PID3001!^)...
    taskkill /PID !PID3001! /F >nul 2>&1
    if errorlevel 1 (
      echo [ERROR] No se pudo cerrar el proceso viejo automaticamente.
      echo [TIP] Cierra el proceso Node del puerto 3001 en el Administrador de tareas y vuelve a ejecutar este script.
      pause
      endlocal & exit /b 1
    ) else (
      echo [OK] Proceso antiguo cerrado.
    )
  ) else (
    echo [WARN] No se pudo identificar el PID del puerto 3001.
    echo [TIP] Cierra cualquier Node/Backend activo y vuelve a ejecutar este script.
    pause
    endlocal & exit /b 1
  )
)

pushd "%BACKEND%"
echo Iniciando backend en %BACKEND%...
node index.js
set "EXIT_CODE=%ERRORLEVEL%"
popd

if not "%EXIT_CODE%"=="0" (
  echo.
  echo [ERROR] El backend finalizo con codigo %EXIT_CODE%.
)

pause
endlocal & exit /b %EXIT_CODE%
