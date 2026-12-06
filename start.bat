@echo off
title Scan and Go
cd /d "%~dp0"

echo.
echo   ===================================
echo        Scan and Go is starting
echo   ===================================
echo.

where node >nul 2>nul
if errorlevel 1 goto no_node

if not exist "server\.env" (
  copy "server\.env.example" "server\.env" >nul
  echo   Created server\.env - open it later to set your UPI ID and admin password.
  echo.
)

if not exist "node_modules" goto install
if not exist "server\node_modules" goto install
if not exist "client\node_modules" goto install
goto seed

:install
echo   Installing packages. First time only, this takes a minute or two...
echo.
call npm run install:all
if errorlevel 1 goto install_failed

:seed
call npm run seed:if-empty --silent
if errorlevel 1 goto no_db

echo.
echo   The app opens in your browser: http://localhost:5173
echo   Admin panel: http://localhost:5173/admin
echo.
echo   Keep this window open while you use the app.
echo   Close it, or press Ctrl+C, to stop.
echo.
call npm run app --silent
pause
exit /b 0

:no_node
echo   Node.js is not installed.
echo   Download the LTS version from https://nodejs.org, install it, then double-click start.bat again.
echo.
pause
exit /b 1

:install_failed
echo.
echo   Installing packages failed. Check your internet connection and try again.
echo.
pause
exit /b 1

:no_db
echo.
echo   Could not connect to MongoDB.
echo   Either start MongoDB on this computer,
echo   or paste your MongoDB Atlas connection string into server\.env as MONGO_URI.
echo   Then double-click start.bat again.
echo.
pause
exit /b 1
