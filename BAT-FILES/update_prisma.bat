@echo off
echo =========================================
echo       UPDATE PRISMA SCHEMA ^& DATABASE
echo =========================================
echo.

cd /d "%~dp0.."

echo [1/2] Mendorong schema ke Database (db push)...
call npx prisma db push
IF %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERROR] Gagal melakukan sinkronisasi database. Silakan periksa koneksi.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo [2/2] Meng-generate ulang Prisma Client (generate)...
call npx prisma generate
IF %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERROR] Gagal meng-generate Prisma Client.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo =========================================
echo       UPDATE PRISMA SELESAI
echo =========================================
pause
