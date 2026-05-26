@echo off
color 0A
echo ===================================================
echo      UPDATE SERVER CLIENT (KOMPUTER PRODUKSI)
echo ===================================================
echo.

echo [1/4] Mengunduh pembaruan terakhir dari GitHub...
git pull origin main

echo.
echo [2/4] Memeriksa dan memperbarui dependensi (jika ada)...
call npm install

echo.
echo [3/4] Melakukan build ulang sistem agar sesuai...
call npm run build

echo.
echo [4/4] Memuat ulang aplikasi di PM2 agar kode baru terbaca...
call pm2 restart all

echo.
echo ===================================================
echo   SELESAI! APLIKASI SERVER SUDAH DIPERBARUI.
echo ===================================================
pause
