@echo off
color 0B
echo ===================================================
echo     MENGUPDATE KODE KE GITHUB (KOMPUTER DEVELOPER)
echo ===================================================
echo.

:: Meminta pengguna memasukkan pesan commit
set /p commit_msg="Masukkan deskripsi pembaruan (contoh: update tampilan): "
if "%commit_msg%"=="" set commit_msg="Update otomatis melalui BAT"

echo.
echo [1/3] Mendeteksi dan menambahkan file yang berubah...
git add .

echo.
echo [2/3] Menyimpan perubahan (Commit)...
git commit -m "%commit_msg%"

echo.
echo [3/3] Mengunggah ke GitHub (Push)...
git push origin main

echo.
echo ===================================================
echo   SELESAI! PERUBAHAN BERHASIL DIUNGGAH KE GITHUB
echo ===================================================
pause
