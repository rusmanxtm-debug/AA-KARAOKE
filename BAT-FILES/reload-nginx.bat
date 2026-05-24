@echo off
:: ============================================================
::  AA Karaoke — Reload Nginx (apply config changes without downtime)
:: ============================================================

cd /d "%~dp0..\nginx-1.30.0"
echo [Nginx] Memeriksa konfigurasi baru...
nginx.exe -t
if %errorlevel% neq 0 (
    echo [ERROR] Konfigurasi INVALID! Reload dibatalkan. Server lama tetap berjalan.
    pause
    exit /b 1
)
echo [Nginx] Reloading konfigurasi...
nginx.exe -s reload
echo [Nginx] Reload selesai. Tidak ada downtime.
