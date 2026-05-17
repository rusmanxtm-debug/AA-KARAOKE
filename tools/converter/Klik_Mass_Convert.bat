@echo off
title AA Karaoke - Mass Multi-Core Converter
cd /d "%~dp0"
echo ======================================================
echo 🚀 AA KARAOKE - MASS CONVERTER (12 CORES PARALLEL)
echo ======================================================
echo.
echo PERINGATAN: 
echo Proses ini akan menggunakan 12 CPU Cores secara bersamaan.
echo File asli format lama (MPG/MKV/AVI) akan LANGSUNG DIHAPUS (ditimpa) 
echo setelah MP4 berhasil dibuat agar tidak memenuhi penyimpanan server.
echo.
echo Jika Anda setuju dan server siap, tekan tombol apa saja untuk mulai...
pause >nul
echo.
echo Memulai proses...
node mass-convert.js
pause
