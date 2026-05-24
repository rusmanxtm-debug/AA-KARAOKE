@echo off
setlocal

echo ===================================================
echo   AA KARAOKE - CONNECTION FIX TOOL (ADMIN MODE)
echo ===================================================
echo.

:: Check for admin rights
net session >nul 2>&1
if %errorLevel% == 0 (
    echo [OK] Running as Administrator.
) else (
    echo [ERROR] PLEASE RUN THIS SCRIPT AS ADMINISTRATOR!
    echo Right-click this file and select "Run as administrator".
    pause
    exit /b 1
)

cd /d "%~dp0.."
echo.
echo 1. Fixing Windows Firewall...
echo ---------------------------------------------------
netsh advfirewall firewall add rule name="AA Karaoke Port 80" dir=in action=allow protocol=TCP localport=80 profile=any >nul 2>&1
netsh advfirewall firewall add rule name="AA Karaoke Port 3000" dir=in action=allow protocol=TCP localport=3000 profile=any >nul 2>&1
netsh advfirewall firewall add rule name="AA Karaoke Port 3001" dir=in action=allow protocol=TCP localport=3001 profile=any >nul 2>&1
echo [OK] Ports 80, 3000, and 3001 are now open.

echo.
echo 2. Switching Network to 'Private'...
echo ---------------------------------------------------
powershell -Command "Set-NetConnectionProfile -Name '*' -NetworkCategory Private"
echo [OK] Wi-Fi set to Private (allows local incoming connections).

echo.
echo 3. Checking Server IP...
echo ---------------------------------------------------
for /f "tokens=4" %%a in ('route print ^| findstr 0.0.0.0 ^| findstr /v 127.0.0.1') do set IP=%%a
echo YOUR SERVER IP IS: %IP%
echo.
echo ===================================================
echo FIX COMPLETE! 
echo.
echo NEXT STEPS:
echo 1. Ensure your Android is connected to the SAME Wi-Fi.
echo 2. Open the Android POS App and connect to http://%IP%
echo ===================================================
pause
