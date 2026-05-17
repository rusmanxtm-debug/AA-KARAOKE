@echo off
TITLE AA Karaoke - Production Server
echo Menjalankan AA Karaoke dalam mode PRODUKSI...
cd /d "%~dp0"

:: Check if .next folder exists (project must be built first)
if not exist ".next" (
    echo [WARNING] Folder .next tidak ditemukan. Menjalankan Build dulu...
    call npm run build
)

echo Server akan berjalan di http://localhost:3000
echo Tekan CTRL+C untuk menghentikan server.
echo.

call npm run prod
pause
