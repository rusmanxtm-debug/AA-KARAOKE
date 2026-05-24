@echo off
:: ============================================================
::  AA Karaoke — BUILD APK AUTOMATIC (Debug Build)
:: ============================================================
@title AA Karaoke — Build APK

cd /d "%~dp0.."
cls
echo.
echo  ╔══════════════════════════════════════════╗
echo  ║         AA KARAOKE — BUILD APK           ║
echo  ╚══════════════════════════════════════════╝
echo.

:: ── [1] Sync Web Assets to Android ──────────────────────────────────────────
echo  [1/3] Menyalin file web terbaru ke folder Android...
call npx capacitor copy android
if %errorlevel% neq 0 (
    echo.
    echo  [ERROR] Gagal menyalin file web Capacitor!
    echo         Pastikan Anda sudah menginstal Node.js dan menjalankan npm install.
    echo.
    pause
    exit /b 1
)
echo  [1/3] File web berhasil disalin ✓
echo.

:: ── [2] Build APK using Gradle ──────────────────────────────────────────────
echo  [2/3] Mengompilasi APK menggunakan Gradle...
cd android
call gradlew.bat assembleDebug
if %errorlevel% neq 0 (
    echo.
    echo  [ERROR] Gagal mengompilasi APK!
    echo         Pastikan Java JDK sudah terinstal dan ditambahkan ke PATH System.
    echo.
    cd ..
    pause
    exit /b 1
)
cd ..
echo.
echo  [2/3] Kompilasi APK sukses ✓
echo.

:: ── [3] Copy APK to Root and Show ───────────────────────────────────────────
echo  [3/3] Menyalin APK ke folder utama...
set SOURCE_APK=android\app\build\outputs\apk\debug\app-debug.apk
set DEST_APK=AA-Karaoke-System.apk

if exist "%SOURCE_APK%" (
    copy /y "%SOURCE_APK%" "%DEST_APK%" >nul
    echo  [3/3] APK berhasil disalin ke: %DEST_APK% ✓
    echo.
    echo  ============================================================
    echo  SUKSES! File APK Anda telah siap!
    echo  Nama File: %DEST_APK%
    echo  ============================================================
    echo.
    explorer.exe /select,"%DEST_APK%"
) else (
    echo  [ERROR] File APK hasil kompilasi tidak ditemukan di %SOURCE_APK%
    pause
    exit /b 1
)

pause
