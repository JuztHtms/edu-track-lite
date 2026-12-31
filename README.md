# EduTrack Hub

EduTrack Hub adalah aplikasi web manajemen tugas dan mata kuliah akademik mahasiswa. Mahasiswa dapat mendaftar dengan identitas akademik, mengambil mata kuliah katalog, membuat mata kuliah kustom dengan kode undangan, mengelola tugas individu maupun kelompok, mengunggah lampiran soal, mengumpulkan jawaban berversi, serta mencari referensi publikasi ilmiah melalui OpenAlex.

## Stack Teknologi

- **Frontend**: Semantic HTML5, CSS3, Bootstrap 5, Vanilla JavaScript (ES6 Modules), Native Fetch API (tanpa framework & tanpa build step)
- **Backend**: PHP 8.1+ (Native PHP), PHP Sessions, Composer (`mongodb/mongodb`, `vlucas/phpdotenv`)
- **Database**: MongoDB / MongoDB Atlas (`ext-mongodb`)
- **API Eksternal (Server-side)**: OpenAlex Works API (`/api/openalex_search.php`)

## Struktur Proyek

```text
edu-track-lite/
├── app/
│   ├── Controllers/       # AuthController, CourseController, TaskController
│   ├── Exceptions/        # HttpException
│   ├── Middleware/        # AuthMiddleware (penjaga sesi PHP)
│   ├── Models/            # User, Course, CourseMember, Task, TaskFile, Submission
│   └── Services/          # UploadService, OpenAlexService
├── config/
│   ├── cors.php           # Penanganan CORS & preflight OPTIONS
│   ├── database.php       # Koneksi MongoDB melalui .env
│   └── session.php        # Konfigurasi cookie sesi PHP (Secure, HttpOnly, SameSite)
├── database/
│   ├── ensure_indexes.php # Script CLI non-destructive untuk membuat index
│   ├── README.md          # Panduan verifikasi DB, index, dan seed katalog
│   └── schema.md          # Dokumentasi schema seluruh collection MongoDB
├── public/
│   ├── index.php          # Halaman status backend PHP
│   └── api/               # Endpoint REST PHP (JSON & multipart FormData)
├── storage/
│   └── uploads/           # Penyimpanan berkas lampiran & pengumpulan tugas
├── frontend/              # Frontend statis Vanilla HTML + Bootstrap 5 + JS (siap Vercel)
│   ├── index.html         # Entry redirect berbasis sesi
│   ├── login.html         # Halaman masuk
│   ├── register.html      # Halaman registrasi mahasiswa
│   ├── dashboard.html     # Beranda & ringkasan tugas
│   ├── courses.html       # Mata kuliah (Saya, Katalog, Kustom, Gabung Kode)
│   ├── course-detail.html # Detail & anggota mata kuliah
│   ├── tasks.html         # Daftar & filter tugas
│   ├── task-form.html     # Buat & ubah tugas
│   ├── task-detail.html   # Detail tugas, lampiran & pengumpulan berversi
│   ├── references.html    # Pencarian publikasi akademik (OpenAlex)
│   ├── profile.html       # Profil akun & status koneksi backend
│   ├── 404.html           # Halaman tidak ditemukan
│   ├── vercel.json        # Konfigurasi static hosting Vercel
│   ├── css/app.css        # Gaya kustom di atas Bootstrap 5 (tema terang & gelap)
│   └── js/
│       ├── config.js      # Konfigurasi API_BASE_URL tanpa secrets
│       ├── core/          # api.js, auth.js, bson.js, theme.js, validation.js
│       ├── services/      # courses.js, tasks.js, references.js
│       ├── ui/            # dom.js, components.js, layout.js
│       └── pages/         # Modul logika spesifik setiap halaman
├── .env.example
└── composer.json
```

## Menjalankan Secara Lokal

### Prasyarat

1. **PHP 8.1+** dengan ekstensi: `mongodb`, `curl`, `fileinfo`, `mbstring`, `json`, `session`
2. **Composer** 2.x
3. **MongoDB** lokal atau **MongoDB Atlas**
4. Static HTTP server apa pun untuk frontend (contoh: `php -S`, `python3 -m http.server`, atau `npx serve`)

### 1. Konfigurasi dan Jalankan Backend PHP

Dari direktori `edu-track-lite`:

```bash
composer install
cp .env.example .env
```

Sesuaikan `.env`:

```env
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DATABASE=eduTracker
FRONTEND_ORIGIN=http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080
SESSION_COOKIE_SAMESITE=Lax
SESSION_COOKIE_SECURE=false
OPENALEX_API_KEY=
OPENALEX_MAILTO=
```

Pastikan index MongoDB tersedia (aman, non-destructive, cukup sekali):

```bash
php database/ensure_indexes.php
```

Jalankan server PHP:

```bash
php -S localhost:8000 -t public
```

### 2. Jalankan Frontend Statis (Vanilla HTML + JS)

Buka terminal kedua di `edu-track-lite/frontend`:

```bash
python3 -m http.server 8080
```

Atau menggunakan PHP built-in server:

```bash
php -S localhost:8080 -t frontend
```

Buka `http://localhost:8080/login.html` di browser. `frontend/js/config.js` secara otomatis mengarah ke `http://localhost:8000/api` saat dijalankan di `localhost`.

## Endpoint Backend API

| Method | Endpoint | Fungsi |
|---|---|---|
| `GET` | `/api/health.php` | Verifikasi koneksi API dan MongoDB |
| `POST` | `/api/register.php` | Registrasi akun mahasiswa baru |
| `POST` | `/api/login.php` | Autentikasi pengguna dan memulai sesi PHP `HttpOnly` |
| `POST` | `/api/logout.php` | Menghapus sesi PHP dan cookie sesi |
| `GET` | `/api/me.php` | Mengembalikan sesi pengguna aktif (`id`, `name`, `role`) |
| `GET` | `/api/courses.php` | Daftar katalog mata kuliah aktif + jumlah anggota & status daftar |
| `GET` | `/api/my_courses.php` | Daftar mata kuliah (katalog & kustom) yang diikuti pengguna |
| `POST` | `/api/enroll_course.php` | Mengambil mata kuliah katalog |
| `POST` | `/api/leave_course.php` | Keluar dari mata kuliah |
| `POST` | `/api/create_course.php` | Membuat mata kuliah kustom dengan `join_code` unik |
| `POST` | `/api/join_course.php` | Bergabung ke mata kuliah kustom menggunakan `join_code` |
| `GET` | `/api/course_detail.php?id={id}` | Detail mata kuliah |
| `DELETE` | `/api/course_detail.php?id={id}` | Menghapus (soft-delete) mata kuliah kustom jika pemilik tunggal |
| `GET` | `/api/course_members.php?course_id={id}` | Daftar anggota aktif mata kuliah |
| `GET` | `/api/tasks.php` | Daftar tugas individu dan proyek kelompok aktif |
| `POST` | `/api/tasks.php` | Membuat tugas baru (wajib anggota aktif `course_id`) |
| `PUT` | `/api/tasks.php?id={id}` | Memperbarui `title`, `description`, `priority`, `deadline` |
| `DELETE` | `/api/tasks.php?id={id}` | Menghapus tugas secara soft delete |
| `GET` | `/api/task_detail.php?id={id}` | Detail lengkap tugas termasuk lampiran |
| `POST` | `/api/upload_task_file.php` | Mengunggah berkas referensi tugas (maks 10 MB) |
| `GET` | `/api/download_task_file.php` | Mengunduh berkas referensi tugas |
| `POST` | `/api/submit_task.php` | Mengumpulkan jawaban berversi dan menandai tugas selesai |
| `GET` | `/api/submission_history.php?task_id={id}` | Riwayat versi pengumpulan tugas |
| `GET` | `/api/download_submission_file.php` | Mengunduh berkas hasil pengumpulan |
| `GET` | `/api/openalex_search.php?q={query}` | Mencari publikasi akademik OpenAlex melalui backend PHP |

## Deployment Frontend (Vercel Static) & Backend PHP

1. **Backend PHP** di-deploy terpisah pada VPS Linux atau container PaaS (Railway, Render Docker, Fly.io) dengan domain HTTPS permanen (jangan mengandalkan URL Cloudflare Quick Tunnel yang bersifat sementara).
2. **Frontend Static di Vercel**:
   - Atur **Root Directory** ke `frontend`.
   - **Framework Preset**: `Other` (tanpa build command, tanpa output directory khusus).
   - **Direkomendasikan (Same-Origin Proxy):** tambahkan rule rewrite `/api/:path*` di bagian paling atas `frontend/vercel.json` mengarah ke domain HTTPS backend PHP permanen Anda:
     ```json
     {
       "source": "/api/:path*",
       "destination": "https://api.domain-permanen-anda.com/api/:path*"
     }
     ```
     Dengan proxy `/api/:path*`, cookie sesi `PHPSESSID` tetap first-party sehingga `SESSION_COOKIE_SAMESITE=Lax` bekerja di semua browser.
   - **Alternatif Cross-Origin Langsung:** set `<meta name="edutrack-api-base-url" content="https://api.domain-permanen-anda.com/api" />` (atau `window.__EDUTRACK_CONFIG__`), atur `FRONTEND_ORIGIN=https://app-anda.vercel.app` dan `SESSION_COOKIE_SAMESITE=None`, `SESSION_COOKIE_SECURE=true` pada backend PHP HTTPS.
