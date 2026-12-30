# EduTrack Hub Database Guide

Panduan pemeriksaan konsistensi database, pembuatan index, penambahan mata kuliah katalog, dan pengujian alur Courses & Enrollment pada MongoDB Atlas maupun MongoDB lokal.

## 1. Konsistensi Database Aktif

Seluruh endpoint PHP (`register.php`, `login.php`, `courses.php`, `my_courses.php`, `tasks.php`, dan lainnya) memuat koneksi melalui `config/database.php` yang selalu memilih database berdasarkan variabel `MONGODB_DATABASE` di `.env`.

Pastikan hanya ada **satu** baris `MONGODB_URI` aktif dan `MONGODB_DATABASE` yang sama di `.env`:

```env
MONGODB_URI="mongodb+srv://<user>:<password>@<cluster-host>/"
MONGODB_DATABASE=eduTracker
FRONTEND_ORIGIN=http://localhost:5173
```

### Memeriksa Database Aktif via API

```bash
curl -s http://localhost:8000/api/health.php
```

Periksa field `"database"` pada respons JSON. Nilai tersebut harus sama dengan `MONGODB_DATABASE` di `.env` (contoh: `eduTracker`).

### Memeriksa Database dan Collection via `mongosh`

> Penting: saat terhubung ke MongoDB Atlas dengan URI tanpa nama database di akhir path, `mongosh` otomatis berada di database `test`. Selalu jalankan `use <MONGODB_DATABASE>` terlebih dahulu sebelum menjalankan query, index, atau seed.

```javascript
show dbs
use eduTracker
db.getName()
show collections
```

### Memeriksa Collection `users`

Jangan pernah menghapus atau membuat ulang collection `users`. Jika `users` belum ada di environment baru, MongoDB akan membuatnya secara otomatis saat registrasi pengguna pertama.

```javascript
use eduTracker
db.users.countDocuments()
db.users.find({}, { name: 1, email: 1, student_id: 1, role: 1, is_active: 1 }).pretty()
```

## 2. Daftar Collection

| No. | Collection | Description |
|---|---|---|
| 1 | `users` | Akun pengguna mahasiswa |
| 2 | `courses` | Mata kuliah katalog (`catalog`) dan kustom (`custom`) |
| 3 | `course_members` | Keanggotaan pengguna pada mata kuliah (`owner` / `student`) |
| 4 | `projects` | Data proyek kelompok |
| 5 | `project_members` | Keanggotaan pengguna pada proyek kelompok |
| 6 | `tasks` | Tugas individu dan kelompok (terhubung ke `courses._id`) |
| 7 | `submissions` | Versi pengumpulan tugas |
| 8 | `comments` | Komentar tugas atau proyek |
| 9 | `notifications` | Notifikasi pengguna |
| 10 | `approval_requests` | Permintaan persetujuan tugas |

Lihat detail seluruh field di [schema.md](./schema.md).

## 3. Index yang Diperlukan (Non-Destructive)

Aplikasi tidak menjalankan migrasi atau seed otomatis setiap kali server dimulai. Buat index satu kali secara aman melalui `mongosh` atau script CLI `php database/ensure_indexes.php`.

### Opsi A: Menggunakan `mongosh`

```javascript
use eduTracker

// 1. Mencegah enrollment duplikat untuk pasangan (course_id, user_id)
db.course_members.createIndex(
  { course_id: 1, user_id: 1 },
  { unique: true, name: "uniq_course_member" }
)

// 2. Mempercepat query My Courses per pengguna
db.course_members.createIndex(
  { user_id: 1, status: 1 },
  { name: "idx_course_members_user_status" }
)

// 3. Menjamin kode undangan unik hanya untuk custom course yang memiliki join_code string
db.courses.createIndex(
  { join_code: 1 },
  {
    unique: true,
    name: "uniq_custom_course_join_code",
    partialFilterExpression: { join_code: { $type: "string" } }
  }
)

// 4. Mempercepat filter katalog aktif
db.courses.createIndex(
  { course_type: 1, is_active: 1 },
  { name: "idx_courses_type_active" }
)

// Verifikasi index
db.course_members.getIndexes()
db.courses.getIndexes()
```

### Opsi B: Menggunakan PHP CLI

```bash
php database/ensure_indexes.php
```

## 4. Menambahkan Course Katalog (Idempotent Seed via `mongosh`)

Gunakan `updateOne` dengan `$setOnInsert` dan `{ upsert: true }` agar aman dijalankan ulang tanpa menimpa atau menduplikasi data yang sudah ada.

```javascript
use eduTracker

const now = new Date();
const catalogCourses = [
  {
    course_code: "IF2041",
    course_name: "Web Programming",
    course_type: "catalog",
    created_by: null,
    description: "Pengembangan aplikasi web modern berbasis HTTP, backend API, dan frontend SPA.",
    is_active: true,
    is_deleted: false,
    lecturer: "Dr. Budi Santoso",
    semester: "Odd",
    academic_year: "2026/2027",
    credits: 3,
    created_at: now,
    updated_at: now
  },
  {
    course_code: "IF2042",
    course_name: "Database Systems",
    course_type: "catalog",
    created_by: null,
    description: "Perancangan basis data relasional dan NoSQL, indexing, serta integritas data.",
    is_active: true,
    is_deleted: false,
    lecturer: "Dr. Siti Rahmawati",
    semester: "Odd",
    academic_year: "2026/2027",
    credits: 3,
    created_at: now,
    updated_at: now
  },
  {
    course_code: "IF2043",
    course_name: "Software Engineering",
    course_type: "catalog",
    created_by: null,
    description: "Arsitektur perangkat lunak, pengujian otomatis, dan kolaborasi tim pengembangan.",
    is_active: true,
    is_deleted: false,
    lecturer: "Ir. Hendra Wijaya, M.T.",
    semester: "Odd",
    academic_year: "2026/2027",
    credits: 3,
    created_at: now,
    updated_at: now
  }
];

catalogCourses.forEach((course) => {
  db.courses.updateOne(
    { course_code: course.course_code, course_type: "catalog" },
    { $setOnInsert: course },
    { upsert: true }
  );
});

db.courses.find({ course_type: "catalog" }, { course_code: 1, course_name: 1, is_active: 1 }).pretty()
```

### Migrasi Dokumen `courses` Lama (Opsional, Non-Destructive)

Jika sebelumnya sudah ada dokumen `courses` tanpa field `course_type` atau `is_active`, backend tetap kompatibel membacanya sebagai katalog aktif. Untuk merapikan dokumen lama tanpa menghapus data:

```javascript
use eduTracker

db.courses.updateMany(
  { course_type: { $exists: false } },
  { $set: { course_type: "catalog", is_active: true, is_deleted: false } }
)
```

## 5. Cara Menguji Enrollment, Custom Course, dan Authorization

Jalankan server PHP (`php -S localhost:8000 -t public`) lalu uji dengan `curl`:

```bash
# 1. Login User A (menyimpan cookie session)
curl -s -c /tmp/user_a.cookies -X POST http://localhost:8000/api/login.php \
  -H "Content-Type: application/json" \
  -d '{"email":"usera@example.com","password":"Password123"}'

# 2. Lihat katalog mata kuliah
curl -s -b /tmp/user_a.cookies http://localhost:8000/api/courses.php

# 3. Ambil mata kuliah katalog (ganti <COURSE_ID> dengan id dari langkah 2)
curl -s -b /tmp/user_a.cookies -X POST http://localhost:8000/api/enroll_course.php \
  -H "Content-Type: application/json" \
  -d '{"course_id":"<COURSE_ID>"}'

# 4. Uji enrollment duplikat (harus ditolak HTTP 409)
curl -i -s -b /tmp/user_a.cookies -X POST http://localhost:8000/api/enroll_course.php \
  -H "Content-Type: application/json" \
  -d '{"course_id":"<COURSE_ID>"}'

# 5. Lihat My Courses User A
curl -s -b /tmp/user_a.cookies http://localhost:8000/api/my_courses.php

# 6. Buat custom course dan ambil join_code dari respons
curl -s -b /tmp/user_a.cookies -X POST http://localhost:8000/api/create_course.php \
  -H "Content-Type: application/json" \
  -d '{"course_code":"IF399-SG","course_name":"Study Group Basis Data","description":"Latihan soal mingguan"}'

# 7. User B bergabung menggunakan join_code
curl -s -b /tmp/user_b.cookies -X POST http://localhost:8000/api/join_course.php \
  -H "Content-Type: application/json" \
  -d '{"join_code":"<JOIN_CODE>"}'

# 8. Lihat anggota course
curl -s -b /tmp/user_a.cookies "http://localhost:8000/api/course_members.php?course_id=<CUSTOM_COURSE_ID>"
```
