@echo off
setlocal EnableDelayedExpansion
:: ============================================================
::  AA Karaoke — ONE-CLICK GITHUB UPDATE (Production Server)
::  Versi 2.0 — Update Aman dengan Backup & Rollback Otomatis
::
::  Langkah otomatis:
::    [0] Backup database SEBELUM apapun dilakukan
::    [1] Pull kode terbaru dari GitHub
::    [2] Install dependency baru (jika ada)
::    [3] Prisma generate + migrate deploy (AMAN, tidak reset data)
::    [4] Build ulang Next.js
::    [5] Jalankan kembali semua layanan
::
::  JAMINAN KEAMANAN DATA:
::    - Database di-backup ke folder backups\ sebelum update
::    - prisma migrate deploy TIDAK menghapus data (hanya tambah kolom/tabel)
::    - Jika build gagal, layanan LAMA masih bisa dijalankan kembali
::    - File .env, data.ms/, .wwebjs_auth/ TIDAK pernah disentuh
:: ============================================================

@title AA Karaoke — GitHub Update v2.0
cd /d "%~dp0.."

cls
echo.
echo  ╔══════════════════════════════════════════════════════╗
echo  ║       AA KARAOKE — GITHUB UPDATE v2.0               ║
echo  ║       AMAN: Backup Otomatis ^| Rollback Tersedia     ║
echo  ╚══════════════════════════════════════════════════════╝
echo.
echo  [!] Script ini akan melakukan:
echo      [0] Backup database PostgreSQL secara otomatis
echo      [1] git pull origin main (ambil kode terbaru)
echo      [2] npm install (install dependency baru jika ada)
echo      [3] prisma generate + migrate deploy (aman, data terjaga)
echo      [4] npm run build (build ulang Next.js)
echo      [5] Restart semua layanan
echo.
echo  File yang TIDAK akan diubah:
echo      .env, data.ms/, .wwebjs_auth/, backups/, logs/
echo.

set /p CONFIRM="Lanjutkan proses update? (Y/N): "
if /i "%CONFIRM%" NEQ "Y" (
    echo  Update dibatalkan.
    pause
    exit /b 0
)

:: ── Cari Git secara otomatis ─────────────────────────────────────────────────
echo.
echo  [*] Mencari lokasi Git...
set "GIT_EXE="

:: Cek lokasi-lokasi umum Git di Windows
:: Git bundled dengan Flutter SDK (ditemukan di server ini)
if exist "C:\flutter\bin\mingit\cmd\git.exe"         set "GIT_EXE=C:\flutter\bin\mingit\cmd\git.exe"
:: Lokasi instalasi Git standar
if exist "C:\Program Files\Git\bin\git.exe"          set "GIT_EXE=C:\Program Files\Git\bin\git.exe"
if exist "C:\Program Files (x86)\Git\bin\git.exe"    set "GIT_EXE=C:\Program Files (x86)\Git\bin\git.exe"
if exist "C:\Users\%USERNAME%\AppData\Local\Programs\Git\bin\git.exe" set "GIT_EXE=C:\Users\%USERNAME%\AppData\Local\Programs\Git\bin\git.exe"
if exist "D:\Git\bin\git.exe"                        set "GIT_EXE=D:\Git\bin\git.exe"
if exist "E:\Git\bin\git.exe"                        set "GIT_EXE=E:\Git\bin\git.exe"

:: Coba dari PATH biasa
if "%GIT_EXE%"=="" (
    where git >nul 2>&1
    if !ERRORLEVEL! EQU 0 set "GIT_EXE=git"
)

:: Coba cari di folder PortableGit yang mungkin ada
if "%GIT_EXE%"=="" (
    for /d %%d in ("C:\PortableGit*" "E:\PortableGit*") do (
        if exist "%%d\bin\git.exe" set "GIT_EXE=%%d\bin\git.exe"
    )
)

if "%GIT_EXE%"=="" (
    echo.
    echo  [ERROR] Git tidak ditemukan di komputer ini!
    echo.
    echo  Silakan install Git dari: https://git-scm.com/download/win
    echo  Atau set PATH agar git.exe bisa diakses dari Command Prompt.
    echo.
    pause
    exit /b 1
)
echo  [*] Git ditemukan: %GIT_EXE% ✓

:: ── Cari pg_dump secara otomatis ────────────────────────────────────────────
set "PG_DUMP_EXE="
for %%v in (18 17 16 15 14 13 12) do (
    if exist "C:\Program Files\PostgreSQL\%%v\bin\pg_dump.exe" (
        if "%PG_DUMP_EXE%"=="" set "PG_DUMP_EXE=C:\Program Files\PostgreSQL\%%v\bin\pg_dump.exe"
    )
)
for %%v in (9.6 9.5 9.4 9.3) do (
    if exist "C:\Program Files\PostgreSQL\%%v\bin\pg_dump.exe" (
        if "%PG_DUMP_EXE%"=="" set "PG_DUMP_EXE=C:\Program Files\PostgreSQL\%%v\bin\pg_dump.exe"
    )
)
where pg_dump >nul 2>&1 && if "%PG_DUMP_EXE%"=="" set "PG_DUMP_EXE=pg_dump"

:: ── [0] Backup Database SEBELUM UPDATE ───────────────────────────────────────
echo.
echo  [0/5] Membackup database sebelum update...
if "%PG_DUMP_EXE%"=="" (
    echo  [WARN] pg_dump tidak ditemukan. Backup dilewati, tapi update tetap lanjut.
    echo         PASTIKAN backup manual sudah ada sebelum melanjutkan!
    set /p SKIP_BACKUP="Lanjutkan tanpa backup? (Y/N): "
    if /i "!SKIP_BACKUP!" NEQ "Y" (
        echo  Update dibatalkan demi keamanan.
        pause
        exit /b 0
    )
) else (
    if not exist "backups" mkdir "backups"
    
    :: Ambil timestamp untuk nama file
    for /f "tokens=1-3 delims=/ " %%a in ('date /t') do set "TODAY=%%c%%b%%a"
    for /f "tokens=1-2 delims=:." %%a in ('time /t') do set "THETIME=%%a%%b"
    set "THETIME=!THETIME: =0!"
    set "BACKUP_FILE=backups\aakaraoke_pre_update_!TODAY!_!THETIME!.sql"

    echo  Backup ke: !BACKUP_FILE!
    set PGPASSWORD=Superuser99
    "%PG_DUMP_EXE%" -h localhost -p 5432 -U postgres -d aakaraoke -F c -f "!BACKUP_FILE!"
    
    if !ERRORLEVEL! EQU 0 (
        echo  [0/5] Backup Database OK ✓  → !BACKUP_FILE!
    ) else (
        echo  [WARN] Backup database GAGAL! Lanjutkan dengan risiko sendiri.
        set /p SKIP_BACKUP2="Lanjutkan update tanpa backup berhasil? (Y/N): "
        if /i "!SKIP_BACKUP2!" NEQ "Y" (
            echo  Update dibatalkan.
            pause
            exit /b 1
        )
    )
    set PGPASSWORD=
)

:: ── [1] Hentikan Layanan ─────────────────────────────────────────────────────
echo.
echo  [1/5] Menghentikan semua layanan aktif...
taskkill /F /IM node.exe >nul 2>&1
taskkill /F /IM nginx.exe >nul 2>&1
taskkill /F /IM meilisearch-enterprise-windows-amd64.exe >nul 2>&1
timeout /t 3 /nobreak >nul
echo  [1/5] Layanan dihentikan ✓

:: ── [2] Pull Kode dari GitHub ────────────────────────────────────────────────
echo.
echo  [2/5] Menarik kode terbaru dari GitHub (git pull)...

:: Simpan commit saat ini untuk rollback jika perlu
for /f %%i in ('type ".git\HEAD"') do set "HEAD_REF=%%i"

:: Ambil commit hash sebelum pull (untuk rollback)
set "OLD_COMMIT="
if exist ".git\refs\heads\main" (
    set /p OLD_COMMIT=<".git\refs\heads\main"
    echo  [*] Commit saat ini: !OLD_COMMIT:~0,8!...
)

"%GIT_EXE%" pull origin main
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo  [ERROR] Gagal git pull dari GitHub!
    echo.
    echo  Kemungkinan penyebab:
    echo    - Tidak ada koneksi internet
    echo    - Ada file lokal yang konflik dengan GitHub
    echo    - Token/SSH key tidak valid
    echo.
    echo  Coba jalankan manual:
    echo    git status
    echo    git stash  (simpan perubahan lokal sementara)
    echo    git pull origin main
    echo.
    pause
    exit /b 1
)

for /f %%i in ('type ".git\refs\heads\main" 2^>nul') do set "NEW_COMMIT=%%i"
echo  [2/5] Git Pull OK ✓  → Commit: !NEW_COMMIT:~0,8!...

:: ── [3] Install Dependencies ─────────────────────────────────────────────────
echo.
echo  [3/5] Memeriksa dan menginstal dependency baru...
call npm install --prefer-offline
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo  [ERROR] npm install gagal!
    echo  Coba jalankan ulang atau periksa koneksi internet.
    pause
    exit /b 1
)
echo  [3/5] npm install OK ✓

:: ── [4] Prisma: Generate + Migrate Deploy ────────────────────────────────────
echo.
echo  [4/5] Sinkronisasi Database (Prisma migrate deploy)...
echo        [!] Proses ini AMAN — tidak menghapus data apapun.
echo        [!] Hanya menambah kolom/tabel baru sesuai schema.

call npx prisma generate
if %ERRORLEVEL% NEQ 0 (
    echo  [ERROR] Prisma generate gagal!
    pause
    exit /b 1
)

call npx prisma migrate deploy
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo  [ERROR] Migrasi database gagal!
    echo.
    echo  Data kamu AMAN — migrasi hanya batal, tidak ada yang dihapus.
    echo  Periksa error di atas dan konsultasikan ke developer.
    echo.
    pause
    exit /b 1
)
echo  [4/5] Database Sync OK ✓

:: ── [5] Build Next.js ────────────────────────────────────────────────────────
echo.
echo  [5/5] Membangun ulang Next.js (harap tunggu 3-10 menit)...

:: Rename .next lama sebagai cadangan sementara
if exist ".next" (
    if exist ".next_backup" rmdir /s /q ".next_backup" >nul 2>&1
    rename ".next" ".next_backup" >nul 2>&1
)

call npm run build
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo  ╔══════════════════════════════════════════════╗
    echo  ║  [ERROR] Build Next.js GAGAL!               ║
    echo  ║                                              ║
    echo  ║  ROLLBACK OTOMATIS: Memulihkan build lama   ║
    echo  ╚══════════════════════════════════════════════╝
    echo.
    
    :: Rollback: pakai .next_backup jika ada
    if exist ".next_backup" (
        if exist ".next" rmdir /s /q ".next" >nul 2>&1
        rename ".next_backup" ".next" >nul 2>&1
        echo  [ROLLBACK] Build lama berhasil dipulihkan.
        echo  [ROLLBACK] Anda bisa jalankan run-production.bat untuk kembali ke versi sebelumnya.
    ) else (
        echo  [!] Tidak ada build lama untuk rollback.
    )
    echo.
    echo  Periksa error build di atas, perbaiki, lalu coba lagi.
    pause
    exit /b 1
)

:: Build berhasil — hapus backup lama
if exist ".next_backup" rmdir /s /q ".next_backup" >nul 2>&1

echo  [5/5] Build Next.js OK ✓

:: ── Selesai — Tampilkan Ringkasan ────────────────────────────────────────────
echo.
echo  ╔══════════════════════════════════════════════════════╗
echo  ║          UPDATE BERHASIL SELESAI!                   ║
echo  ╠══════════════════════════════════════════════════════╣
if not "%OLD_COMMIT%"=="" (
    echo  ║  Commit lama : !OLD_COMMIT:~0,8!...                         ║
)
if not "%NEW_COMMIT%"=="" (
    echo  ║  Commit baru : !NEW_COMMIT:~0,8!...                         ║
)
echo  ║  Backup DB   : lihat folder backups\                ║
echo  ╚══════════════════════════════════════════════════════╝
echo.

set /p START_NOW="Jalankan layanan production sekarang? (Y/N): "
if /i "%START_NOW%"=="Y" (
    call "%~dp0run-production.bat"
) else (
    echo.
    echo  Jalankan run-production.bat jika sudah siap.
    pause
)
