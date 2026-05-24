# 🔄 Panduan Update Aplikasi AA Karaoke dari GitHub

Dokumen ini menjelaskan cara melakukan update aplikasi dari GitHub secara aman
tanpa menghilangkan data transaksi, pelanggan, atau konfigurasi server.

---

## 📁 Script yang Tersedia

| Script | Fungsi | Kapan Digunakan |
|--------|--------|-----------------|
| `update-aplikasi.bat` | **Update lengkap dari GitHub** | Setiap ada update fitur dari developer |
| `run-production.bat` | Jalankan semua layanan | Setiap hari / setelah PC restart |
| `backup-db.bat` | Backup database manual | Sebelum update besar / setiap hari |
| `restore-db.bat` | Restore database dari backup | Darurat — jika perlu rollback data |
| `stop-server.bat` | Hentikan semua layanan | Sebelum matikan PC server |

---

## 🚀 Cara Update dari GitHub (Langkah Normal)

### Cukup jalankan satu file:

```
BAT-FILES\update-aplikasi.bat
```

Script ini akan **otomatis** melakukan:

1. ✅ **Backup database** → disimpan ke folder `backups\`
2. ✅ **Hentikan layanan** (Node, Nginx, Meilisearch)
3. ✅ **git pull origin main** → ambil kode terbaru
4. ✅ **npm install** → install dependency baru jika ada
5. ✅ **prisma migrate deploy** → update struktur DB (AMAN, tidak hapus data)
6. ✅ **npm run build** → build ulang Next.js
7. ✅ **Tanya apakah mau langsung jalankan layanan**

---

## 🛡️ Jaminan Keamanan Data

> **Data TIDAK akan hilang** karena:

- `prisma migrate deploy` hanya **menambah** kolom/tabel baru, tidak pernah menghapus data
- Database di-backup **sebelum** proses update dimulai
- Jika build gagal, `.next` lama otomatis **di-rollback** sehingga layanan bisa tetap jalan
- File `.env`, `data.ms/`, `.wwebjs_auth/`, `backups/`, `logs/` **tidak pernah diubah** oleh git

---

## ⚠️ Jika Update Gagal

### Skenario 1: git pull gagal
```
Layanan masih aman. Tidak ada perubahan apapun.
Cek koneksi internet atau token GitHub.
```

### Skenario 2: Build Next.js gagal
```
Script otomatis rollback ke build (.next) sebelumnya.
Jalankan run-production.bat → sistem berjalan dengan versi lama.
Laporkan error build ke developer.
```

### Skenario 3: Perlu rollback data (sangat jarang)
```
Jalankan: BAT-FILES\restore-db.bat
Pilih file backup dari daftar yang ditampilkan.
```

---

## 🔧 Setup Task Scheduler — Backup Otomatis Harian

Agar database di-backup otomatis setiap malam:

1. Buka **Task Scheduler** (cari di Start Menu)
2. Klik **Create Task**
3. **General tab**: Nama = `AA Karaoke Backup DB` → pilih "Run whether user logged on or not"
4. **Triggers tab**: New → Daily → pukul **02:00**
5. **Actions tab**: New → Start a Program → `E:\App\AA-KARAOKE\BAT-FILES\backup-db.bat`
6. **Conditions tab**: Hapus centang "Start only if on AC power"
7. Klik OK → masukkan password Windows jika diminta

Backup akan tersimpan di `E:\App\AA-KARAOKE\backups\` — hanya 7 file terakhir disimpan.

---

## 📋 Alur Kerja Harian Normal

```
Pagi (server baru nyala):
  → Jalankan: run-production.bat

Saat ada update dari developer:
  → Jalankan: update-aplikasi.bat
  → Tunggu proses selesai (~5-10 menit)
  → Pilih Y untuk langsung jalankan layanan

Malam (server akan dimatikan):
  → Jalankan: stop-server.bat
  (backup otomatis berjalan jam 02:00 via Task Scheduler)
```
