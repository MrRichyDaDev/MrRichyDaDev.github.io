@echo off
title Nova
cd /d "%~dp0"
echo.
echo   Nova - design Roblox UI, play it in Studio
echo   ------------------------------------------
echo.
where node >nul 2>nul
if errorlevel 1 goto nonode
for /f "delims=" %%v in ('node -v') do set NODEV=%%v
echo   Node %NODEV% found.
if exist node_modules\electron goto installed
echo   First run: installing the app. This takes a minute or two...
call npm install --no-audit --no-fund
if errorlevel 1 goto installfail
:installed
echo   Setting up the Roblox Studio plugin...
node bridge\install-plugin.js
echo.
echo   Starting Nova...
call npm start
if errorlevel 1 goto fallback
exit /b 0

:nonode
echo   Node.js was not found on this computer.
echo   Install the LTS version from https://nodejs.org and then run this file again.
start "" https://nodejs.org
echo.
pause
exit /b 1

:installfail
echo.
echo   The install did not finish. Check your internet connection and run this file again.
echo.
pause
exit /b 1

:fallback
echo.
echo   The app window could not start, so Nova is opening in your browser instead.
echo   Keep this window open while you design.
start "" http://127.0.0.1:34872
node bridge\server.js
pause
