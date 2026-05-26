@echo off
setlocal
set "ROOT=%~dp0"
set "FRONTEND=%ROOT%frontend"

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

pushd "%FRONTEND%"
echo Iniciando frontend en %FRONTEND%...
npm run dev
set "EXIT_CODE=%ERRORLEVEL%"
popd

if not "%EXIT_CODE%"=="0" (
  echo.
  echo [ERROR] El frontend finalizo con codigo %EXIT_CODE%.
)

pause
endlocal & exit /b %EXIT_CODE%
