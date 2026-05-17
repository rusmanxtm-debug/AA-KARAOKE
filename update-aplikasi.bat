@echo off
:: ============================================================
::  AA Karaoke — ONE-CLICK GITHUB UPDATE (Khusus Windows Server)
::
::  Jalankan script ini di server cabang untuk menarik update
::  fitur terbaru dari GitHub secara aman tanpa merusak database.
:: ============================================================

@title AA Karaoke — GitHub Auto Update
cd /d "%~dp0"

cls
echo.
echo  ╔══════════════════════════════════════════╗
echo  ║      AA KARAOKE — GITHUB AUTO UPDATE     ║
echo  ╚══════════════════════════════════════════╝
echo.
echo  [!] Script ini akan:
echo      1. Menghentikan semua layanan kasir sementara.
echo      2. Menarik update kode terbaru dari GitHub.
echo      3. Melakukan migrasi database secara AMAN.
echo      4. Membangun ulang (rebuild) Next.js.
echo      5. Menjalankan kembali seluruh layanan.
echo.
set /p CONFIRM="Lanjutkan proses update? (Y/N): "
if /i "%CONFIRM%" NEQ "Y" (
    echo  Update dibatalkan.
    pause
    exit /b 0
)

:: ── [1] Stop Layanan Aktif ──────────────────────────────────────────────────
echo.
echo  [1/6] Menghentikan semua layanan aktif...
taskkill /F /IM node.exe >nul 2>&1
taskkill /F /IM nginx.exe >nul 2>&1
taskkill /F /IM meilisearch-enterprise-windows-amd64.exe >nul 2>&1
echo  [1/6] Layanan berhasil dihentikan ✓

:: ── [2] Pull Code dari GitHub ───────────────────────────────────────────────
echo.
echo  [2/6] Menarik kode terbaru dari GitHub...
call git pull origin main
if %ERRORLEVEL% NEQ 0 (
    echo  [ERROR] Gagal menarik kode dari GitHub! Periksa koneksi internet server.
    pause
    exit /b %ERRORLEVEL%
)
echo  [2/6] Git Pull OK ✓

:: ── [3] Install Dependency Baru ──────────────────────────────────────────────
echo.
echo  [3/6] Menginstal library/package baru jika ada...
call npm install
if %ERRORLEVEL% NEQ 0 (
    echo  [ERROR] Gagal menginstal packages!
    pause
    exit /b %ERRORLEVEL%
)
echo  [3/6] npm install OK ✓

:: ── [4] Migrasi Database AMAN (Prisma) ───────────────────────────────────────
echo.
echo  [4/6] Menyelaraskan struktur database (Aman untuk data transaksi)...
call npx prisma generate
if %ERRORLEVEL% NEQ 0 (
    echo  [ERROR] Prisma generate gagal!
    pause
    exit /b %ERRORLEVEL%
)

:: npx prisma migrate deploy HANYA menerapkan perubahan skema tanpa mereset data
call npx prisma migrate deploy
if %ERRORLEVEL% NEQ 0 (
    echo  [ERROR] Migrasi database gagal!
    pause
    exit /b %ERRORLEVEL%
)
echo  [4/6] Sinkronisasi Database OK ✓

:: ── [5] Rebuild Next.js ──────────────────────────────────────────────────────
echo.
echo  [5/6] Membangun ulang aplikasi Next.js (Harap tunggu)...
call npm run build
if %ERRORLEVEL% NEQ 0 (
    echo  [ERROR] Build Next.js gagal!
    pause
    exit /b %ERRORLEVEL%
)
echo  [5/6] Build Aplikasi OK ✓

:: ── [6] Menjalankan Kembali Seluruh Layanan ─────────────────────────────────
echo.
echo  [6/6] Menjalankan kembali seluruh layanan kasir...
echo.
echo  ======================================================
echo   PROSES UPDATE SELESAI! MEMULAI LAYANAN PRODUCTION...
echo  ======================================================
echo.
timeout /t 3 >nul
call "%~dp0run-production.bat"
