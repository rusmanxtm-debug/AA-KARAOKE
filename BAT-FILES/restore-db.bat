@echo off
setlocal EnableDelayedExpansion
:: ============================================================================
::  AA Karaoke — Database Restore Script
::  Gunakan ini HANYA jika perlu rollback database ke backup tertentu.
::
::  PERINGATAN: Restore akan MENGGANTIKAN seluruh database saat ini!
::              Pastikan sudah backup database yang ada sebelum restore.
:: ============================================================================

title AA Karaoke - Database Restore
cd /d "%~dp0.."

SET BACKUP_DIR=E:\App\AA-KARAOKE\backups
SET DB_NAME=aakaraoke
SET DB_USER=postgres
SET DB_HOST=localhost
SET DB_PORT=5432
SET DB_PASS=Superuser99

cls
echo.
echo  ╔══════════════════════════════════════════════════════╗
echo  ║       AA KARAOKE — DATABASE RESTORE                 ║
echo  ║  PERINGATAN: Ini akan menimpa database saat ini!    ║
echo  ╚══════════════════════════════════════════════════════╝
echo.

:: ── Auto-detect pg_restore ──────────────────────────────────────────────────
SET "PG_RESTORE="
for %%v in (18 17 16 15 14 13 12) do (
    if exist "C:\Program Files\PostgreSQL\%%v\bin\pg_restore.exe" (
        if "!PG_RESTORE!"=="" SET "PG_RESTORE=C:\Program Files\PostgreSQL\%%v\bin\pg_restore.exe"
    )
)
for %%v in (9.6 9.5 9.4 9.3) do (
    if exist "C:\Program Files\PostgreSQL\%%v\bin\pg_restore.exe" (
        if "!PG_RESTORE!"=="" SET "PG_RESTORE=C:\Program Files\PostgreSQL\%%v\bin\pg_restore.exe"
    )
)
if "%PG_RESTORE%"=="" (
    where pg_restore >nul 2>&1
    if !ERRORLEVEL! EQU 0 SET "PG_RESTORE=pg_restore"
)
if "%PG_RESTORE%"=="" (
    echo [ERROR] pg_restore tidak ditemukan!
    pause
    exit /b 1
)

:: ── Tampilkan daftar backup yang tersedia ────────────────────────────────────
echo  Daftar backup yang tersedia:
echo.
set COUNT=0
for /f "delims=" %%f in ('dir /b /o-d "%BACKUP_DIR%\aakaraoke_*.sql" 2^>nul') do (
    set /a COUNT+=1
    echo    [!COUNT!] %%f
    set "BACKUP_!COUNT!=%%f"
)

if %COUNT% EQU 0 (
    echo  [!] Tidak ada file backup di folder: %BACKUP_DIR%
    pause
    exit /b 1
)

echo.
set /p CHOICE="Pilih nomor backup yang akan di-restore (1-%COUNT%), atau tekan Enter untuk batal: "
if "%CHOICE%"=="" (
    echo  Restore dibatalkan.
    pause
    exit /b 0
)

set "SELECTED_FILE=!BACKUP_%CHOICE%!"
if "%SELECTED_FILE%"=="" (
    echo  [ERROR] Nomor tidak valid.
    pause
    exit /b 1
)

echo.
echo  File yang akan di-restore: %SELECTED_FILE%
echo.
echo  ╔══════════════════════════════════════════════════════╗
echo  ║  PERINGATAN KERAS:                                  ║
echo  ║  Semua data yang ada di database akan ditimpa!      ║
echo  ║  Pastikan kamu sudah backup data terkini!           ║
echo  ╚══════════════════════════════════════════════════════╝
echo.
set /p CONFIRM="Ketik RESTORE untuk melanjutkan (atau Enter untuk batal): "
if /i "%CONFIRM%" NEQ "RESTORE" (
    echo  Restore dibatalkan.
    pause
    exit /b 0
)

:: ── Hentikan layanan sebelum restore ────────────────────────────────────────
echo.
echo  [*] Menghentikan layanan...
taskkill /F /IM node.exe >nul 2>&1

:: ── Lakukan restore ──────────────────────────────────────────────────────────
echo  [*] Memulai restore database dari: %SELECTED_FILE%
SET PGPASSWORD=%DB_PASS%
"%PG_RESTORE%" -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d %DB_NAME% --clean --if-exists "%BACKUP_DIR%\%SELECTED_FILE%"
SET PGPASSWORD=

if %ERRORLEVEL% EQU 0 (
    echo.
    echo  [OK] Restore database berhasil!
    echo.
    echo  Jalankan run-production.bat untuk memulai layanan kembali.
) else (
    echo.
    echo  [ERROR] Restore gagal! Cek error di atas.
)
echo.
pause
