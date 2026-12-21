@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Please install Node.js 24 LTS from https://nodejs.org/
 pause
 exit /b 1
)
set HOST=127.0.0.1
if not defined PORT set PORT=4173
echo PageKit Studio - http://127.0.0.1:%PORT%/
echo Keep this window open while editing. Press Ctrl+C to stop.
start "" /b node launch.mjs
node server.mjs
if errorlevel 1 pause
