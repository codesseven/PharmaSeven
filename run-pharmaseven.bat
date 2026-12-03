@echo off
title PHARMA SEVEN - Enterprise Pharmacy ERP
color 0A
cls
echo ========================================================================
echo   PHARMA SEVEN - Complete Enterprise Pharmacy ERP
echo   A Product by CODESSEVEN ^| Smart Pharmacy. Smarter Business.
echo ========================================================================
echo.
echo [1/3] Checking Node.js runtime environment...
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH!
    echo Please install Node.js from https://nodejs.org
    pause
    exit /b 1
)
node -v

echo.
echo [2/3] Starting PHARMA SEVEN NestJS Production Server...
echo Host: http://localhost:5000
echo Engine: PostgreSQL 18 (Prisma ORM) ^& SQLite Offline Sync
echo.
echo [3/3] Launching Web Application in default browser...
start http://localhost:5000

echo.
echo ========================================================================
echo   PHARMA SEVEN NESTJS BACKEND SERVER RUNNING ON PORT 5000
echo   Multi-Tenant Pharmacy ERP ^& POS Terminal Live
echo   Press Ctrl + C in this window to stop the server.
echo ========================================================================
echo.
if exist backend\dist\src\main.js (
    node backend\dist\src\main.js
) else (
    node server\index.js
)
pause
