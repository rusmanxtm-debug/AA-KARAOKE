@echo off
echo ==========================================
echo   AA KARAOKE - Start Dev Services
echo ==========================================
cd /d "%~dp0.."

:: [1] Start Nginx (Reverse Proxy Port 80)
echo [1/4] Starting Nginx (Reverse Proxy Port 80)...
.\nginx-1.30.0\nginx.exe -t -p .\nginx-1.30.0\ -c conf\nginx.conf >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Konfigurasi Nginx invalid! Periksa nginx-1.30.0\conf\nginx.conf
    pause
    exit /b 1
)
taskkill /F /IM nginx.exe >nul 2>&1
start "" /B .\nginx-1.30.0\nginx.exe -p .\nginx-1.30.0\ -c conf\nginx.conf
timeout /t 2 /nobreak >nul
echo [1/4] Nginx OK ✓

:: [2-4] Start dev backend and database
echo [2-4] Starting Backend Services (DEV mode)...
call npx concurrently --kill-others-on-fail --prefix "[{name}]" --names "SOCKET,NEXTJS,MEILI" ^
    --prefix-colors "cyan,green,yellow" ^
    "node socket-server.js" ^
    "next dev -H 0.0.0.0" ^
    "meilisearch-enterprise-windows-amd64.exe --db-path ./data.ms --no-analytics"

:: Stop Nginx when concurrently exits
echo Stopping Nginx...
taskkill /F /IM nginx.exe >nul 2>&1
pause
