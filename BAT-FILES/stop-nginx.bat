@echo off
:: ============================================================
::  AA Karaoke — Stop Nginx
:: ============================================================

cd /d "%~dp0..\nginx-1.30.0"
echo [Nginx] Menghentikan Nginx...
nginx.exe -s stop
timeout /t 2 /nobreak >nul
echo [Nginx] Nginx dihentikan.
