@echo off
title PHARMA SEVEN - Build Executable (.exe)
color 0A
cls
echo ========================================================================
echo   PHARMA SEVEN - Building Windows Desktop Executable (PharmaSeven.exe)
echo   A Product by CODESSEVEN ^| Smart Pharmacy. Smarter Business.
echo ========================================================================
echo.
echo [1/2] Compiling Production Frontend...
call npm --prefix client run build
echo.
echo [2/2] Compiling Native Windows Desktop Launcher (PharmaSeven.exe)...
C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /target:winexe /out:PharmaSeven.exe /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.dll launcher\PharmaSevenLauncher.cs
echo.
if exist PharmaSeven.exe (
    echo ========================================================================
    echo   SUCCESS! PharmaSeven.exe has been generated in:
    echo   %CD%\PharmaSeven.exe
    echo.
    echo   You can now double-click 'PharmaSeven.exe' to launch PharmaSeven!
    echo ========================================================================
) else (
    echo [ERROR] Compilation failed!
)
pause
