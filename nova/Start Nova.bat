@echo off
cd /d "%~dp0"
where npm >nul 2>nul || (echo Node.js is required. Get it from https://nodejs.org and run this again. & pause & exit /b)
if not exist node_modules (echo Installing Nova, this only happens once... & call npm install)
call npm run install-plugin
call npm start
