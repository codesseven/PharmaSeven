@echo off
title PHARMA SEVEN - Production Build
color 0B
cls
echo ========================================================================
echo   Building PHARMA SEVEN Production Bundle
echo   A Product by CODESSEVEN ^| Smart Pharmacy. Smarter Business.
echo ========================================================================
echo.
echo [1/3] Installing client and NestJS backend dependencies...
call npm --prefix backend install
call npm --prefix client install
echo.
echo [2/3] Generating Prisma ORM Client...
cd backend
call npx prisma generate
cd ..
echo.
echo [3/3] Compiling React Client and NestJS Backend...
call npm --prefix client run build
call npm --prefix backend run build
echo.
echo ========================================================================
echo   Production Build Complete! Double-click 'run-pharmaseven.bat' to run.
echo ========================================================================
pause
