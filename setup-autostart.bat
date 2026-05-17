@echo off
TITLE AA Karaoke - Setup Auto Start
echo Mendaftarkan aplikasi ke Windows Startup...
cd /d "%~dp0"

:: Set path to the run-production.bat
set "target=%~dp0run-production.bat"
set "shortcut=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\AA-Karaoke-Production.lnk"

:: Use PowerShell to create the shortcut
powershell -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('%shortcut%'); $s.TargetPath = '%target%'; $s.WorkingDirectory = '%~dp0'; $s.Save()"

if %errorlevel% equ 0 (
    echo.
    echo [SUCCESS] Shortcut telah dibuat di folder Startup.
    echo Aplikasi akan otomatis berjalan dalam mode Produksi setiap kali komputer dinyalakan.
) else (
    echo.
    echo [ERROR] Gagal membuat shortcut. Pastikan Anda memiliki izin yang cukup.
)

pause
