@echo off
echo ==========================================
echo    AA_KARWIN - Production Build
echo ==========================================
cd /d "%~dp0"
echo Running npm run build...
call npm run build
echo.
echo Build completed!
pause
