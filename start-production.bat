@echo off
REM ============================================================================
REM  AA Karaoke — Production Startup Script (Windows)
REM  Jalankan sebagai Administrator agar PM2 & Nginx bisa start
REM ============================================================================

title AA Karaoke - Starting Services
color 0A

SET APP_DIR=E:\App\AA-KARAOKE
SET NGINX_DIR=E:\App\AA-KARAOKE\nginx-1.30.0

echo.
echo  =========================================
echo   AA KARAOKE — Production Startup
echo  =========================================
echo.

REM ── [1] Validate Node / PM2 ──────────────────────────────────────────────────
where node >nul 2>nul
IF %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js tidak ditemukan! Install dulu dari nodejs.org
    pause & exit /b 1
)
where pm2 >nul 2>nul
IF %ERRORLEVEL% NEQ 0 (
    echo [INFO] PM2 belum terinstall. Menginstall...
    npm install -g pm2
)

REM ── [2] Cek Meilisearch ───────────────────────────────────────────────────────
tasklist /fi "IMAGENAME eq meilisearch.exe" 2>nul | find /i "meilisearch.exe" >nul
IF %ERRORLEVEL% NEQ 0 (
    echo [INFO] Memulai Meilisearch...
    start "Meilisearch" /MIN cmd /c "E:\meilisearch\meilisearch.exe --master-key="" --no-analytics"
    timeout /t 3 /nobreak >nul
) ELSE (
    echo [OK] Meilisearch sudah berjalan.
)

REM ── [3] Build Next.js (jika perlu) ───────────────────────────────────────────
IF "%1"=="--build" (
    echo [INFO] Building Next.js...
    cd /d %APP_DIR%
    call npm run build
    IF %ERRORLEVEL% NEQ 0 (
        echo [ERROR] Build gagal! Periksa TypeScript errors di atas.
        pause & exit /b 1
    )
    echo [OK] Build berhasil.
)

REM ── [4] Start/Restart services via PM2 ───────────────────────────────────────
echo [INFO] Memulai layanan via PM2...
cd /d %APP_DIR%

pm2 describe aa-karaoke-web >nul 2>nul
IF %ERRORLEVEL% EQU 0 (
    echo [INFO] Merestart aa-karaoke-web...
    pm2 restart aa-karaoke-web
) ELSE (
    echo [INFO] Memulai aa-karaoke-web (baru)...
    pm2 start ecosystem.config.js --env production --only aa-karaoke-web
)

pm2 describe aa-karaoke-socket >nul 2>nul
IF %ERRORLEVEL% EQU 0 (
    echo [INFO] Merestart aa-karaoke-socket...
    pm2 restart aa-karaoke-socket
) ELSE (
    echo [INFO] Memulai aa-karaoke-socket (baru)...
    pm2 start ecosystem.config.js --env production --only aa-karaoke-socket
)

REM ── [5] Start Nginx ──────────────────────────────────────────────────────────
tasklist /fi "IMAGENAME eq nginx.exe" 2>nul | find /i "nginx.exe" >nul
IF %ERRORLEVEL% EQU 0 (
    echo [INFO] Mereload Nginx config...
    cd /d %NGINX_DIR%
    nginx.exe -s reload
) ELSE (
    echo [INFO] Memulai Nginx...
    cd /d %NGINX_DIR%
    start "" nginx.exe
)

REM ── [6] Tunggu lalu cek status ───────────────────────────────────────────────
echo.
echo [INFO] Menunggu services ready...
timeout /t 5 /nobreak >nul

echo.
echo [INFO] Status PM2:
pm2 list

echo.
echo  =========================================
echo   AKSES: http://192.168.1.99
echo   Health: http://192.168.1.99/api/health
echo  =========================================
echo.
pause
