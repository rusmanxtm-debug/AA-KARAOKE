@echo off
:: ============================================================
::  AA Karaoke — BUILD & DEPLOY (Hanya saat ada update kode)
::
::  Gunakan script ini HANYA ketika:
::    - Pertama kali setup
::    - Setelah ada perubahan kode (update fitur)
::
::  JANGAN gunakan ini setiap hari. Gunakan run-production.bat
:: ============================================================

@title AA Karaoke — Build & Deploy
cd /d "%~dp0.."

cls
echo.
echo  ╔══════════════════════════════════════════╗
echo  ║      AA KARAOKE — BUILD ^& DEPLOY         ║
echo  ╚══════════════════════════════════════════╝
echo.
echo  [!] Proses ini membutuhkan waktu 3-10 menit.
echo      Jangan tutup window ini.
echo.
pause

:: ── [1] Prisma Generate ─────────────────────────────────────────────────────
echo.
echo  [1/3] Generating Prisma Database Client...
call npx prisma generate
if %ERRORLEVEL% NEQ 0 (
    echo  [ERROR] Prisma generate gagal!
    pause
    exit /b %ERRORLEVEL%
)
echo  [1/3] Prisma OK ✓

:: ── [2] Next.js Build ───────────────────────────────────────────────────────
echo.
echo  [2/3] Building Next.js Application...
echo        ^(ini proses paling lama, harap tunggu^)
call npm run build
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo  [ERROR] Build gagal! Lihat error di atas.
    pause
    exit /b %ERRORLEVEL%
)
echo  [2/3] Build OK ✓

:: ── [3] Verifikasi ──────────────────────────────────────────────────────────
echo.
echo  [3/3] Verifying build output...
if exist ".next\BUILD_ID" (
    set /p BUILD_ID=<.next\BUILD_ID
    echo  [3/3] Build ID: %BUILD_ID% ✓
) else (
    echo  [WARNING] .next\BUILD_ID tidak ditemukan, tapi lanjutkan...
)

echo.
echo  ╔══════════════════════════════════════════╗
echo  ║         BUILD SELESAI!                   ║
echo  ╠══════════════════════════════════════════╣
echo  ║  Sekarang jalankan: run-production.bat   ║
echo  ╚══════════════════════════════════════════╝
echo.

set /p START_NOW="Langsung jalankan production sekarang? (Y/N): "
if /i "%START_NOW%"=="Y" (
    call "%~dp0run-production.bat"
) else (
    echo  Jalankan run-production.bat jika siap.
    pause
)
