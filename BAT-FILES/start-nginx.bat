@echo off
:: ============================================================
::  AA Karaoke — Start Nginx (as Reverse Proxy)
::  Jalankan sebagai Administrator
:: ============================================================

cd /d "%~dp0..\nginx-1.30.0"

echo [Nginx] Memeriksa konfigurasi...
nginx.exe -t
if %errorlevel% neq 0 (
    echo [ERROR] Konfigurasi Nginx INVALID! Periksa nginx-1.30.0\conf\nginx.conf
    pause
    exit /b 1
)

echo [Nginx] Konfigurasi OK. Memulai Nginx...
start "" nginx.exe

timeout /t 2 /nobreak >nul

:: Verifikasi Nginx berjalan
tasklist /FI "IMAGENAME eq nginx.exe" 2>nul | find /I "nginx.exe" >nul
if %errorlevel% equ 0 (
    echo [Nginx] BERHASIL DIMULAI di port 80
    echo [Nginx] Akses: http://192.168.1.99
    echo [Nginx] Logs : nginx-1.30.0\logs\error.log
) else (
    echo [ERROR] Nginx gagal berjalan! Periksa logs\error.log
    pause
)
