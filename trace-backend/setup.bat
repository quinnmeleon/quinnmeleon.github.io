@echo off
rem Puts the service behind the last sketchbook spread online, in your own Cloudflare account (free plan).
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed yet. The download page opens now.
  start "" https://nodejs.org/en/download
  pause
  exit /b 1
)
if not exist "node_modules\.package-lock.json" (
  echo First start: getting the Cloudflare tool, about one minute...
  call npm ci --no-fund --no-audit
  if errorlevel 1 (
    echo That did not work. Check the internet connection and open this file again.
    pause
    exit /b 1
  )
)
node setup.mjs
pause
