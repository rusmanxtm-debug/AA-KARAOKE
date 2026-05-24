@echo off
setlocal EnableDelayedExpansion
:: ============================================================================
::  AA Karaoke — Database Backup Script v2.0 (Windows)
::
::  Backup otomatis database PostgreSQL ke folder backups\
::  Simpan 7 backup terakhir, hapus yang lebih lama secara otomatis.
::
::  Setup Task Scheduler (backup otomatis setiap hari):
::    1. Buka Task Scheduler → Create Task
::    2. Action: Run Program
::       Program: E:\App\AA-KARAOKE\BAT-FILES\backup-db.bat
::    3. Trigger: Daily at 02:00
::    4. General: Run whether user logged on or not → Run as Administrator
::    5. Conditions: Uncheck "Start only if on AC power"
:: ============================================================================

title AA Karaoke - Database Backup

SET APP_DIR=E:\App\AA-KARAOKE
SET BACKUP_DIR=E:\App\AA-KARAOKE\backups
SET DB_NAME=aakaraoke
SET DB_USER=postgres
SET DB_HOST=localhost
SET DB_PORT=5432
SET DB_PASS=Superuser99
SET MAX_BACKUPS=7

:: ── Auto-detect pg_dump (berbagai versi PostgreSQL) ─────────────────────────
SET "PG_DUMP="
for %%v in (18 17 16 15 14 13 12) do (
    if exist "C:\Program Files\PostgreSQL\%%v\bin\pg_dump.exe" (
        if "!PG_DUMP!"=="" SET "PG_DUMP=C:\Program Files\PostgreSQL\%%v\bin\pg_dump.exe"
    )
)
:: Cek versi dengan minor number seperti 9.3, 9.6, dll
for %%v in (9.6 9.5 9.4 9.3) do (
    if exist "C:\Program Files\PostgreSQL\%%v\bin\pg_dump.exe" (
        if "!PG_DUMP!"=="" SET "PG_DUMP=C:\Program Files\PostgreSQL\%%v\bin\pg_dump.exe"
    )
)
:: Coba dari PATH global
if "%PG_DUMP%"=="" (
    where pg_dump >nul 2>&1
    if !ERRORLEVEL! EQU 0 SET "PG_DUMP=pg_dump"
)
if "%PG_DUMP%"=="" (
    echo [ERROR] pg_dump tidak ditemukan! Backup dibatalkan.
    echo         Pastikan PostgreSQL terinstall dengan benar.
    exit /b 1
)

:: ── Buat direktori backup jika belum ada ─────────────────────────────────────
if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"

:: ── Generate nama file dengan timestamp ──────────────────────────────────────
for /f "tokens=2 delims==" %%a in ('wmic OS Get localdatetime /value') do set "DT=%%a"
set "TIMESTAMP=%DT:~0,4%-%DT:~4,2%-%DT:~6,2%_%DT:~8,2%-%DT:~10,2%"
SET "FILENAME=aakaraoke_%TIMESTAMP%.sql"
SET "FILEPATH=%BACKUP_DIR%\%FILENAME%"

echo [%DATE% %TIME%] Memulai backup database...
echo [INFO] pg_dump: %PG_DUMP%
echo [INFO] Target : %FILEPATH%

:: ── Jalankan pg_dump ─────────────────────────────────────────────────────────
SET PGPASSWORD=%DB_PASS%
"%PG_DUMP%" -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d %DB_NAME% -F c -f "%FILEPATH%"
SET PGPASSWORD=

IF %ERRORLEVEL% EQU 0 (
    echo [OK] Backup berhasil: %FILENAME%
) ELSE (
    echo [ERROR] Backup GAGAL! Cek koneksi database dan pastikan PostgreSQL berjalan.
    exit /b 1
)

:: ── Hapus backup lama (lebih dari MAX_BACKUPS file) ───────────────────────────
echo [INFO] Membersihkan backup lama (maksimal %MAX_BACKUPS% file)...
set COUNT=0
for /f "delims=" %%f in ('dir /b /o-d "%BACKUP_DIR%\aakaraoke_*.sql" 2^>nul') do (
    set /a COUNT+=1
    if !COUNT! GTR %MAX_BACKUPS% (
        echo [INFO] Menghapus backup lama: %%f
        del "%BACKUP_DIR%\%%f"
    )
)

echo [%DATE% %TIME%] Backup selesai. Total backup tersimpan: %COUNT% file.
echo.
