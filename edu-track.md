# EduTrack Hub — Progress & Handover Notes

> Dokumentasi status proyek per 31 Desember 2026. Dokumen ini merangkum keputusan, progres dari percakapan pengerjaan, kendala, dan langkah berikutnya. Status yang belum diuji langsung ditandai **Perlu verifikasi**.

## 1. Tujuan Proyek

EduTrack Hub adalah aplikasi web untuk membantu mahasiswa mengelola tugas akademik dan proyek kelompok dalam satu tempat.

Target yang ingin dicapai:
- Memusatkan pengelolaan tugas, deadline, dan progres akademik.
- Memudahkan mahasiswa membuat, melihat, memperbarui, dan menyelesaikan tugas.
- Mendukung pengelompokan tugas berdasarkan mata kuliah/kelas.
- Memungkinkan mahasiswa bergabung ke kelas katalog atau membuat kelas khusus bersama teman.
- Menyediakan koordinasi tugas kelompok dengan pembagian tanggung jawab dan pemantauan progres.
- Menyediakan aplikasi web responsif yang dapat diakses melalui desktop maupun perangkat mobile.
- Menyimpan data secara persisten di database online sehingga perubahan data tetap tersimpan meskipun aplikasi ditutup atau diakses dari perangkat lain.

**Prinsip pengerjaan:** prioritaskan fitur inti yang benar-benar berjalan, alur sederhana, dan implementasi yang sesuai kebutuhan proyek. Hindari menambah kompleksitas yang tidak diperlukan.

## 2. Repository dan Struktur Teknologi

- Repository: https://github.com/JuztHtms/edu-track-lite
- Branch kerja yang dirujuk: `main`
- Frontend: React 18, Vite 5, JavaScript, React Router v6, CSS biasa, Fetch API.
- Backend: PHP native, Composer, MongoDB PHP Library, PHP session.
- Database: MongoDB Atlas.
- Konfigurasi frontend: `frontend/vite.config.js`
- Konfigurasi Vercel: `frontend/vercel.json`
- Contoh konfigurasi frontend: `frontend/.env.example`
- Backend memiliki struktur yang pernah diidentifikasi: `app/`, `config/`, `database/`, `public/api/`, `storage/uploads/`, dan `composer.json`.

Dependensi backend yang tercatat:
- `mongodb/mongodb: ^2.6`
- `vlucas/phpdotenv: ^5.8`
- Autoload PSR-4: `App\\ => app/`

Frontend menggunakan script:
- `npm run dev`
- `npm run build`
- `npm run preview`

Vite berjalan pada port 5173 dan konfigurasi development mem-proxy `/api` ke `VITE_DEV_PROXY_TARGET` atau default `http://127.0.0.1:8000`.

## 3. Progres dan Keputusan yang Sudah Tercatat

### 3.1 Database dan backend
- MongoDB Atlas telah berhasil terhubung dari lingkungan lokal menurut konfirmasi pengguna.
- Backend menggunakan PHP native dan MongoDB; koneksi database tidak dilakukan langsung dari browser.
- URI MongoDB dan kredensial harus disimpan di file environment backend, bukan di frontend atau repository.
- Database yang dipakai aplikasi harus konsisten dengan nilai `MONGODB_DATABASE` pada konfigurasi backend.

### 3.2 Frontend
- Frontend React/Vite berada di direktori `frontend/`.
- Root repository tidak memiliki `package.json`; ini bukan alasan untuk menjalankan `npm init` di root. Perintah npm frontend dijalankan dari direktori `frontend/`.
- Konfigurasi SPA Vercel yang tercatat sebelumnya mengarahkan semua route ke `/index.html`.
- Vite telah memiliki proxy API untuk development lokal.

### 3.3 Pengelolaan kelas/kursus
Kebutuhan yang telah disepakati:
- Mahasiswa dapat memilih/bergabung ke kelas katalog.
- Mahasiswa dapat membuat kelas khusus bersama teman.
- Teman dapat bergabung ke kelas khusus menggunakan kode undangan.
- Form pembuatan tugas menampilkan pilihan kelas yang memang diikuti pengguna, bukan meminta pengguna mengetik MongoDB ObjectId secara manual.

Rancangan data yang pernah disarankan (implementasi aktual **Perlu verifikasi**):
- `courses`: `course_code`, `course_name`, `course_type` (`catalog` atau `custom`), `created_by`, `join_code`, `description`, `is_active`, timestamp.
- `course_members`: `course_id`, `user_id`, `role` (`owner` atau `student`), `status` (`active` atau `pending`), `joined_at`.
- Indeks unik yang disarankan: `{ course_id: 1, user_id: 1 }`.
- Kelas katalog dapat memiliki `created_by: null`; pembuat kelas khusus menjadi owner.
- Backend harus memvalidasi bahwa pengguna terdaftar sebagai anggota kelas sebelum tugas dibuat.

### 3.4 Navigasi halaman Courses
- Pernah dilaporkan bahwa URL berikut menampilkan Page Not Found:
  - `/courses?tab=browse`
  - `/courses?tab=create`
  - `/courses?tab=join`
- Prompt perbaikan untuk Claude CLI telah disiapkan agar route `/courses` dan tiga tab tersebut dibuat serta dihubungkan ke API nyata.
- Hasil implementasi dan pengujian setelah prompt **belum dikonfirmasi**. Jangan menganggap masalah ini sudah selesai.

## 4. Kendala dan Hal yang Belum Terselesaikan

1. **Route Courses — Perlu verifikasi/perbaikan.** Pastikan `/courses` terdaftar di React Router dan ketiga tab browse, create, join dapat dibuka langsung maupun melalui navigasi.
2. **Tombol dan alur interaksi — Perlu pengujian.** Sebelumnya pengguna melaporkan tombol yang tersedia tidak berfungsi dan meminta halaman penambahan kursus. Pastikan tombol benar-benar menjalankan aksi, bukan sekadar elemen visual.
3. **Katalog kelas kosong — Perlu verifikasi.** Sebelumnya halaman `/tasks/new` menampilkan pesan “No courses are available yet”. Periksa apakah data kelas katalog sudah di-seed dan apakah endpoint mengembalikan kelas yang relevan.
4. **Database MongoDB yang aktif — Perlu verifikasi.** Pernah terlihat prompt mongosh berakhir pada database `test` dan koleksi yang terlihat hanya `courses`. Pastikan aplikasi dan mongosh sedang memeriksa database yang sama dengan `MONGODB_DATABASE`. Jangan menghapus atau mengubah data sebelum memastikan database target.
5. **Relasi pengguna-kelas — Perlu verifikasi.** Pastikan proses enroll, membuat kelas khusus, join dengan kode, daftar kelas milik pengguna, dan validasi membership di backend berjalan konsisten.
6. **Integrasi form tugas — Perlu verifikasi.** Dropdown kelas harus mengambil kelas aktif milik pengguna. Backend harus menolak `course_id` yang tidak valid atau bukan milik kelas yang diikuti pengguna.
7. **Deployment produksi — Belum dilakukan/Belum dikonfirmasi.** Belum ada konfirmasi bahwa frontend dan backend sudah tersedia di domain publik.
8. **Hosting backend PHP — Belum diputuskan final.** Vercel cocok untuk frontend React/Vite, tetapi jangan mengasumsikan backend PHP native dapat dijalankan sebagai aplikasi PHP konvensional di Vercel.
9. **Budget dan domain — Menunggu keputusan pengguna.** Pilihan anggaran hosting bulanan dan status domain belum dijawab.
10. **Upload dan session — Perlu diuji pada produksi.** Pastikan penyimpanan file tidak bergantung pada filesystem serverless/ephemeral dan session/cookie tetap bekerja lintas request melalui HTTPS.

## 5. Rencana Arsitektur Deployment

Arsitektur yang direkomendasikan berdasarkan stack saat ini:

```
Browser
  |
  v
Vercel — React/Vite frontend
  |
  | /api/*
  v
VPS — Nginx + PHP-FPM + PHP MongoDB extension
  |
  v
MongoDB Atlas
```

Pembagian tanggung jawab:
- **Vercel:** hosting frontend React/Vite.
- **VPS:** menjalankan backend PHP native, API, session, dan penyimpanan upload yang persisten.
- **MongoDB Atlas:** database online persisten.

Konfigurasi frontend Vercel yang telah dibahas:
- Root Directory: `frontend`
- Framework: Vite
- Build Command: `npm run build`
- Output Directory: `dist`

Jika menggunakan rewrite API di `frontend/vercel.json`, aturan API harus diletakkan sebelum fallback SPA. Contoh konseptual (ganti domain API dengan domain backend sebenarnya):

```json
{
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://api.DOMAIN-AKTUAL/api/:path*"
    },
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

Untuk request yang memakai PHP session, uji cookie dan konfigurasi kredensial secara nyata. Frontend dapat menggunakan `fetch` dengan `credentials: "include"` bila diperlukan. Jangan menganggap rewrite otomatis menyelesaikan seluruh konfigurasi session/CORS.

**Catatan penting:**
- Jangan menaruh `MONGODB_URI`, password database, atau secret backend pada variabel frontend berawalan `VITE_`; variabel tersebut dapat terekspos ke browser.
- Jangan menghubungkan browser langsung ke MongoDB Atlas.
- Jangan mengandalkan penyimpanan lokal Vercel untuk upload permanen.
- Docker/Kubernetes tidak diperlukan untuk tahap awal proyek ini.

## 6. Urutan Pengerjaan Berikutnya

### Prioritas 1 — Pastikan aplikasi lokal stabil
- Buka repository dan periksa perubahan terbaru di branch `main`.
- Jalankan frontend dari `frontend/` dan backend PHP secara lokal.
- Jalankan `npm run build` dari direktori frontend.
- Perbaiki route Courses dan semua tombol yang belum berfungsi.
- Uji browse/enroll kelas katalog, create kelas khusus, join dengan kode, dan daftar kelas pengguna.
- Uji pembuatan tugas dengan dropdown kelas dan validasi backend.

### Prioritas 2 — Verifikasi database
- Cocokkan `MONGODB_DATABASE` pada environment backend dengan database yang diperiksa melalui mongosh.
- Periksa koleksi dan indeks yang diperlukan.
- Pastikan data pengguna dan kelas berada di database yang benar.
- Gunakan data uji yang aman; jangan menghapus database/collection untuk mengatasi masalah yang belum dipahami.

### Prioritas 3 — Siapkan deployment
- Tentukan budget VPS bulanan dan status domain.
- Provision VPS yang mendukung Nginx, PHP-FPM, Composer, ekstensi PHP MongoDB, HTTPS, dan storage persisten.
- Deploy backend dan atur environment variable rahasia di server.
- Uji endpoint backend melalui domain HTTPS.
- Deploy frontend ke Vercel dengan root directory `frontend`.
- Atur API rewrite/proxy jika pendekatan ini dipilih.

### Prioritas 4 — Uji end-to-end setelah online
- Registrasi dan login.
- Session tetap aktif saat berpindah halaman dan melakukan request API.
- Browse dan enroll kelas katalog.
- Buat kelas khusus dan join menggunakan kode.
- Buat, baca, ubah, dan hapus tugas sesuai hak akses.
- Pastikan data tetap ada setelah refresh, logout/login, dan akses dari perangkat lain.
- Uji upload jika fitur tersebut digunakan.

## 7. Informasi yang Masih Dibutuhkan dari Pengguna

Keputusan yang masih ditunggu sebelum memilih hosting:
- Budget backend/VPS per bulan: gratis, di bawah Rp100.000, Rp100.000–Rp200.000, Rp200.000–Rp350.000, atau fleksibel.
- Domain: belum punya, sudah punya, atau berencana membeli nanti.

Pilihan ini akan menentukan provider dan konfigurasi deployment. Jangan membeli layanan sebelum kebutuhan resource, biaya, dan dukungan PHP extension diverifikasi.

## 8. Checklist Status

- [x] Repository GitHub tersedia.
- [x] Stack frontend React/Vite dan backend PHP native telah ditetapkan.
- [x] MongoDB Atlas berhasil terhubung dari lingkungan lokal (berdasarkan konfirmasi pengguna).
- [x] Kebutuhan kelas katalog dan kelas khusus telah dirumuskan.
- [ ] Route `/courses` dan tab browse/create/join terverifikasi berjalan.
- [ ] Semua tombol utama berfungsi.
- [ ] Katalog dan membership kelas terhubung ke database dengan benar.
- [ ] Form tugas menggunakan dropdown kelas pengguna.
- [ ] Build frontend berhasil pada kondisi kode terbaru.
- [ ] Backend PHP ter-deploy ke hosting publik.
- [ ] Frontend ter-deploy ke Vercel.
- [ ] Session, API, upload, dan CRUD lulus pengujian produksi.
- [ ] Budget hosting dan domain diputuskan.

---

**Aturan pembaruan dokumen:** setiap kali ada perubahan besar, perbarui bagian progres, kendala, checklist, dan tanggal status. Bedakan antara *sudah diimplementasikan*, *sudah diuji*, dan *baru direncanakan*.
