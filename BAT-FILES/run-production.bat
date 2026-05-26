@echo off
:: ============================================================
::  AA Karaoke — START SEMUA SERVICES (Penggunaan Harian)
::
::  Jalankan script ini setiap hari / setelah PC restart.
::  TIDAK melakukan build ulang.
::
::  Yang dijalankan:
::    [1] Nginx          (Reverse Proxy, Port 80)
::    [2] Socket Server  (WebSocket + Streaming, Port 3001)
::    [3] Next.js        (App Server, Port 3000)
::    [4] Meilisearch    (Search Engine, Port 7700)
:: ============================================================

@title AA Karaoke — Production
cd /d "%~dp0.."

cls
echo.
echo  ╔══════════════════════════════════════════╗
echo  ║        AA KARAOKE — PRODUCTION           ║
echo  ╚══════════════════════════════════════════╝
echo.

:: ── Pastikan .next folder ada (sudah pernah di-build) ──────────────────────
if not exist ".next" (
    echo [ERROR] Folder .next tidak ditemukan!
    echo         Jalankan dulu: build-and-deploy.bat
    echo.
    pause
    exit /b 1
)

:: ── Auto: Apply Migrasi Database jika ada yang pending ──────────────────────
echo  [*] Memeriksa migrasi database yang belum diterapkan...
call npx prisma migrate deploy >nul 2>&1
if %errorlevel% EQU 0 (
    echo  [*] Database OK ✓
) else (
    echo  [WARN] Prisma migrate deploy gagal — layanan tetap dijalankan.
    echo         Cek koneksi database jika ada fitur yang bermasalah.
)
echo.

:: ── [1] Mulai Nginx ─────────────────────────────────────────────────────────
echo  [1/4] Starting Nginx ^(Reverse Proxy Port 80^)...
.\nginx-1.30.0\nginx.exe -t -p .\nginx-1.30.0\ -c conf\nginx.conf >nul 2>&1
if %errorlevel% neq 0 (
    echo  [ERROR] Konfigurasi Nginx invalid! Periksa nginx-1.30.0\conf\nginx.conf
    pause
    exit /b 1
)
:: Hentikan Nginx lama jika ada, lalu start baru
taskkill /F /IM nginx.exe >nul 2>&1
start "" /B .\nginx-1.30.0\nginx.exe -p .\nginx-1.30.0\ -c conf\nginx.conf
timeout /t 2 /nobreak >nul
echo  [1/4] Nginx OK ✓

:: ── [2,3,4] Mulai Backend Services bersamaan ─────────────────────────────────
echo.
echo  [2-4] Starting Backend Services...
echo.
echo  ┌─────────────────────────────────────────────┐
echo  │  Nginx       → http://192.168.1.99          │
echo  │  Next.js     → http://127.0.0.1:3000        │
echo  │  Socket Svr  → http://127.0.0.1:3001        │
echo  │  Meilisearch → http://127.0.0.1:7700        │
echo  ├─────────────────────────────────────────────┤
echo  │  TV Box URL : http://192.168.1.99/tv/[ROOM] │
echo  │  Admin      : http://192.168.1.99/kasir      │
echo  │  Mobile     : http://192.168.1.99/mobile     │
echo  └─────────────────────────────────────────────┘
echo.
echo  Tekan Ctrl+C untuk menghentikan semua services.
echo.

call npx concurrently --kill-others-on-fail --prefix "[{name}]" --names "SOCKET,NEXTJS,MEILI" ^
    --prefix-colors "cyan,green,yellow" ^
    "node socket-server.js" ^
    "next start -H 0.0.0.0 -p 3000" ^
    "meilisearch-enterprise-windows-amd64.exe --db-path ./data.ms --no-analytics"

:: Jika sampai sini, berarti ada service yang crash
echo.
echo  [!] Satu atau lebih services berhenti. Menghentikan Nginx...
.\nginx-1.30.0\nginx.exe -s stop -p .\nginx-1.30.0\ >nul 2>&1
echo.
pause
