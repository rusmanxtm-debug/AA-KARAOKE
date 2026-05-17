@echo off
title AA Karaoke - Batch Converter
cd /d "%~dp0"
echo Memulai program konversi lagu...
echo Mohon tunggu sebentar sedang mengecek database...
node convert.js
pause
