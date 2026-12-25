@echo off
rem Builds the site exactly as it goes online and shows it. Close the window to stop.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed yet. The download page opens now.
  echo Install the LTS version, then open this file again.
  start "" https://nodejs.org/en/download
  pause
  exit /b 1
)
if not exist "node_modules\.package-lock.json" (
  echo First start: getting two tools, about one minute...
  call npm ci --no-fund --no-audit
  if errorlevel 1 (
    echo That did not work. Check the internet connection and open this file again.
    pause
    exit /b 1
  )
)
call npm run preview
pause
