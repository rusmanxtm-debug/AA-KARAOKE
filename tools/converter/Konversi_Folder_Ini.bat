@echo off
title AA Karaoke - Pure Local Folder Converter
set TARGET_DIR=%~dp0

echo ======================================================
echo 🚀 AA KARAOKE - PURE FOLDER CONVERTER (MULTI-CORE)
echo ======================================================
echo.
echo PERINGATAN:
echo Script ini MURNI HANYA MEMBACA FOLDER (TIDAK MEMBACA DATABASE).
echo Script akan mencari semua lagu berformat lama (MPG/AVI/MKV)
echo HANYA di dalam folder tempat Anda menaruh file .bat ini:
echo [%TARGET_DIR%]
echo.
echo File asli format lama akan LANGSUNG DIHAPUS (ditimpa) 
echo setelah MP4 berhasil dibuat agar tidak memenuhi penyimpanan.
echo.
echo Jika Anda setuju, tekan tombol apa saja untuk mulai...
pause >nul
echo.
echo Memulai proses...

:: Pindah ke direktori utama AA Karaoke untuk menjalankan Node.js
cd /d "C:\AA_KARAOKE_DEPLOY\Project_Source"
node tools\converter\mass-convert-local.js "%TARGET_DIR%"

echo.
pause
