@echo off
rem Obre PUPIL al navegador. Tanca aquesta finestra per aturar-la.
cd /d "%~dp0"
set "PATH=%~dp0.eines\node;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo Cal Node.js 22 o superior: https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules call npm ci
if not exist dist call npm run build
call npm run preview -- --open
pause
