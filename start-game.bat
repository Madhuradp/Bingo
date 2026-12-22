@echo off
cd /d "%~dp0"
title Chits
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get the LTS version from https://nodejs.org and then run this again.
  pause
  exit /b 1
)
echo Getting things ready. The first time takes a minute.
call npm install --no-audit --no-fund
if errorlevel 1 ( pause & exit /b 1 )
call npm run build
if errorlevel 1 ( pause & exit /b 1 )
start "" cmd /c "timeout /t 3 >nul & start http://localhost:3000"
call npm start
pause
