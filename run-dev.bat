@echo off
title PHARMA SEVEN - Development Mode
color 0E
cls
echo ========================================================================
echo   Starting PHARMA SEVEN in Development Mode
echo   (Vite HMR on :3000 + NestJS PostgreSQL Backend on :5000)
echo ========================================================================
echo.
start "PHARMA SEVEN NestJS Backend" cmd /k "cd backend && npm run start:dev"
timeout /t 2 >nul
start "PHARMA SEVEN Client" cmd /k "cd client && npm run dev"
timeout /t 3 >nul
start http://localhost:3000
