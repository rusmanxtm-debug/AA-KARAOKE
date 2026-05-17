@echo off
REM ============================================================================
REM  AA Karaoke — Database Backup Script (Windows)
REM  Simpan di Task Scheduler agar jalan otomatis setiap malam pukul 02:00
REM
REM  Setup Task Scheduler:
REM    Action: Run Program → E:\App\AA-KARAOKE\backup-db.bat
REM    Trigger: Daily at 02:00
REM    Run as: Administrator
REM ============================================================================

title AA Karaoke - Database Backup

SET APP_DIR=E:\App\AA-KARAOKE
SET BACKUP_DIR=E:\App\AA-KARAOKE\backups
SET PG_DUMP=C:\Program Files\PostgreSQL\16\bin\pg_dump.exe
SET DB_NAME=aakaraoke
SET DB_USER=postgres
SET DB_HOST=localhost
SET DB_PORT=5432
SET MAX_BACKUPS=7

REM ── Buat direktori backup jika belum ada ─────────────────────────────────────
if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"

REM ── Generate nama file dengan timestamp ──────────────────────────────────────
for /f "tokens=1-4 delims=/ " %%a in ('date /t') do set TODAY=%%d-%%b-%%c
for /f "tokens=1-2 delims=: " %%a in ('time /t') do set HOUR=%%a%%b
SET FILENAME=aakaraoke_backup_%TODAY%_%HOUR%.sql
SET FILEPATH=%BACKUP_DIR%\%FILENAME%

echo [%DATE% %TIME%] Memulai backup ke %FILEPATH%...

REM ── Jalankan pg_dump ─────────────────────────────────────────────────────────
SET PGPASSWORD=Superuser99
"%PG_DUMP%" -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d %DB_NAME% -F c -f "%FILEPATH%"

IF %ERRORLEVEL% EQU 0 (
    echo [OK] Backup berhasil: %FILENAME%
) ELSE (
    echo [ERROR] Backup GAGAL! Cek log PostgreSQL.
    exit /b 1
)

REM ── Hapus backup lama (lebih dari MAX_BACKUPS hari) ───────────────────────────
echo [INFO] Membersihkan backup lama (maksimal %MAX_BACKUPS% file)...
for /f "skip=%MAX_BACKUPS% delims=" %%f in ('dir /b /o-d "%BACKUP_DIR%\*.sql" 2^>nul') do (
    echo [INFO] Menghapus backup lama: %%f
    del "%BACKUP_DIR%\%%f"
)

echo [%DATE% %TIME%] Backup selesai.
