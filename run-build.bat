@echo off
TITLE AA Karaoke - Building Project
echo [1/2] Sedang membangun aplikasi (Next.js Build)...
cd /d "%~dp0"
call npm run build
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Build GAGAL! Silakan periksa pesan error di atas.
    pause
    exit /b %errorlevel%
)
echo.
echo [2/2] Build BERHASIL! 
echo Anda sekarang bisa menjalankan 'run-production.bat' untuk mode Produksi.
pause
