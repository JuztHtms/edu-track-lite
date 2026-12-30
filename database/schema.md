# EduTrack Hub Database Schema

Dokumentasi struktur collection MongoDB untuk EduTrack Hub. Seluruh endpoint backend menggunakan database aktif yang dikonfigurasi melalui `MONGODB_DATABASE` pada file `.env`.

## 1. Collection: `users`

Menyimpan informasi akun pengguna EduTrack Hub. Collection ini dibuat secara alami oleh MongoDB pada registrasi pertama.

| Field | Data Type | Description |
|---|---|---|
| `_id` | ObjectId | Unique user identifier |
| `name` | String | User's full name |
| `email` | String | Lowercased unique user email address |
| `password_hash` | String | Hashed password (`password_hash`) |
| `student_id` | String | Student identification number (NIM) |
| `program_study` | String | Study program |
| `avatar` | String / Null | Profile picture path or null |
| `is_active` | Boolean | Account active status (`true` / `false`) |
| `role` | String | User role (`student`) |
| `created_at` | Date | Account creation date |
| `updated_at` | Date | Last update date |

## 2. Collection: `courses`

Menyimpan mata kuliah katalog (dikelola pengelola aplikasi) maupun mata kuliah kustom (dibuat mahasiswa dengan kode undangan). Field `owner_id` tidak diwajibkan pada dokumen `courses` karena mata kuliah katalog tidak dimiliki oleh satu mahasiswa tertentu.

| Field | Data Type | Description |
|---|---|---|
| `_id` | ObjectId | Unique course identifier |
| `course_code` | String | Course code (contoh: `IF2041`) |
| `course_name` | String | Course name |
| `course_type` | String | `catalog` atau `custom` (dokumen lama tanpa field ini diperlakukan sebagai `catalog`) |
| `created_by` | ObjectId / Null | `null` untuk course katalog; ObjectId pembuat untuk course `custom` |
| `description` | String | Ringkasan mata kuliah |
| `join_code` | String / Null | Kode undangan unik (hanya untuk `course_type: "custom"`) |
| `is_active` | Boolean | Status aktif mata kuliah (`true` / `false`) |
| `is_deleted` | Boolean | Status soft delete (`false` secara default) |
| `lecturer` | String / Null | Nama dosen (opsional) |
| `semester` | String / Null | Semester akademik (opsional) |
| `academic_year` | String / Null | Tahun ajaran (opsional) |
| `credits` | Integer / Null | Jumlah SKS (opsional) |
| `created_at` | Date | Creation date |
| `updated_at` | Date | Last update date |

## 3. Collection: `course_members`

Menyimpan relasi keanggotaan (many-to-many) antara `users` dan `courses`.

| Field | Data Type | Description |
|---|---|---|
| `_id` | ObjectId | Unique membership identifier |
| `course_id` | ObjectId | Referensi ke `courses._id` |
| `user_id` | ObjectId | Referensi ke `users._id` |
| `role` | String | `owner` (pembuat custom course) atau `student` (peserta katalog / anggota undangan) |
| `status` | String | `active` atau `pending` |
| `joined_at` | Date | Tanggal bergabung |

**Required Indexes:**
- Unique compound index: `{ course_id: 1, user_id: 1 }` (`unique: true`) untuk mencegah enrollment duplikat.
- Query index: `{ user_id: 1, status: 1 }` untuk mempercepat `GET /api/my_courses.php`.

## 4. Collection: `projects`

Menyimpan informasi proyek yang dibuat dalam EduTrack Hub.

| Field | Data Type | Description |
|---|---|---|
| `_id` | ObjectId | Unique project identifier |
| `course_id` | ObjectId | Related course ID |
| `name` | String | Project name |
| `description` | String | Project description |
| `leader_id` | ObjectId | Project leader ID |
| `created_by` | ObjectId | User who created the project |
| `deadline` | Date | Project deadline |
| `status` | String | Project status |
| `created_at` | Date | Creation date |
| `updated_at` | Date | Last update date |

## 5. Collection: `project_members`

Menyimpan data keanggotaan pengguna dalam proyek.

| Field | Data Type | Description |
|---|---|---|
| `_id` | ObjectId | Unique membership identifier |
| `project_id` | ObjectId | Related project ID |
| `user_id` | ObjectId | Related user ID |
| `role` | String | Member role in the project (`leader` / `member`) |
| `joined_at` | Date | Date the user joined |
| `status` | String | Membership status (`active`) |

## 6. Collection: `tasks`

Menyimpan informasi tugas individu maupun tugas kelompok. Pembuatan tugas memvalidasi bahwa pengguna terdaftar aktif pada `course_id` di collection `course_members`.

| Field | Data Type | Description |
|---|---|---|
| `_id` | ObjectId | Unique task identifier |
| `task_type` | String | `individual`, `group_main`, atau `group_subtask` |
| `title` | String | Task title |
| `description` | String | Task description |
| `owner_id` | ObjectId / Null | Task owner ID (untuk tugas individual) |
| `course_id` | ObjectId | Related course ID (`courses._id`) |
| `project_id` | ObjectId / Null | Related project ID (`projects._id`) |
| `parent_task_id` | ObjectId / Null | Parent task ID |
| `created_by` | ObjectId | User who created the task |
| `assigned_to` | ObjectId / Null | Assigned user ID |
| `status` | String | Task status (`todo` / `done`) |
| `priority` | String | Task priority (`low` / `medium` / `high`) |
| `deadline` | Date / Null | Task deadline |
| `attachments` | Array | Task reference file attachments |
| `is_deleted` | Boolean | Soft delete flag |
| `deleted_at` | Date / Null | Soft delete timestamp |
| `created_at` | Date | Creation date |
| `updated_at` | Date | Last update date |

## 7. Collection: `submissions`

Menyimpan data pengumpulan jawaban tugas oleh pengguna.

| Field | Data Type | Description |
|---|---|---|
| `_id` | ObjectId | Unique submission identifier |
| `task_id` | ObjectId | Related task ID |
| `submitted_by` | ObjectId | User who submitted the task |
| `answer_text` | String | Text answer |
| `files` | Array | Submitted answer files |
| `version` | Integer | Submission version |
| `status` | String | `active` atau `superseded` |
| `submitted_at` | Date | Submission date |
| `deleted_at` | Date / Null | Deletion date |
| `created_at` | Date | Creation date |
| `updated_at` | Date | Last update date |

## 8. Collection: `comments`

Menyimpan komentar pengguna pada tugas atau proyek.

| Field | Data Type | Description |
|---|---|---|
| `_id` | ObjectId | Unique comment identifier |
| `task_id` | ObjectId | Related task ID |
| `project_id` | ObjectId | Related project ID |
| `user_id` | ObjectId | User who created the comment |
| `content` | String | Comment content |
| `parent_comment_id` | ObjectId / Null | Parent comment ID |
| `created_at` | Date | Creation date |
| `updated_at` | Date | Last update date |

## 9. Collection: `notifications`

Menyimpan notifikasi untuk pengguna EduTrack Hub.

| Field | Data Type | Description |
|---|---|---|
| `_id` | ObjectId | Unique notification identifier |
| `user_id` | ObjectId | Notification recipient ID |
| `type` | String | Notification type |
| `title` | String | Notification title |
| `message` | String | Notification message |
| `related_task_id` | ObjectId | Related task ID |
| `related_project_id` | ObjectId | Related project ID |
| `related_submission_id` | ObjectId | Related submission ID |
| `is_read` | Boolean | Read status |
| `created_at` | Date | Creation date |

## 10. Collection: `approval_requests`

Menyimpan permintaan persetujuan tugas atau pengumpulan tugas.

| Field | Data Type | Description |
|---|---|---|
| `_id` | ObjectId | Unique approval request identifier |
| `task_id` | ObjectId | Related task ID |
| `submission_id` | ObjectId | Related submission ID |
| `project_id` | ObjectId | Related project ID |
| `requested_by` | ObjectId | User who requested approval |
| `reviewed_by` | ObjectId | User who reviewed the request |
| `status` | String | Approval status |
| `request_note` | String | Request note |
| `review_note` | String | Review note |
| `requested_at` | Date | Request date |
| `reviewed_at` | Date | Review date |
