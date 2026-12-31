# Deployment EduTrack (Vercel + Render + MongoDB Atlas)

Frontend statis (HTML/CSS/JavaScript + Bootstrap) di Vercel; backend PHP API di Render; database di MongoDB Atlas. Tidak perlu Node.js atau build frontend.

## 1. Backend Render
- Hubungkan repo GitHub dan pilih branch `deployment-cleanup` untuk menguji sebelum merge.
- New Web Service → runtime **Docker**; Dockerfile `./Dockerfile`, root directory kosong.
- Gunakan port `10000` (Dockerfile sudah mengonfigurasi Apache).
- Set environment variables melalui dashboard, **jangan commit nilai rahasia**:
  - `MONGODB_URI`: connection string Atlas.
  - `MONGODB_DATABASE`: nama database yang digunakan.
  - `FRONTEND_ORIGIN`: URL lengkap frontend Vercel, mis. `https://nama-aplikasi.vercel.app`.
  - `SESSION_COOKIE_SECURE=true`
  - `SESSION_COOKIE_SAMESITE=Lax` (untuk proxy API same-origin).
  - `OPENALEX_API_KEY` / `OPENALEX_MAILTO` jika digunakan.
- Pastikan Atlas Network Access mengizinkan IP keluar backend; pada hosting dengan egress IP dinamis, perlu kebijakan jaringan yang sesuai.
- Setelah deploy, periksa `https://NAMA-BACKEND.onrender.com/api/health.php` dan log Render.

## 2. Frontend Vercel
- Import repository, pilih branch yang sudah diuji/di-merge.
- Root Directory: `frontend`; Framework Preset: `Other`.
- Build Command: kosong; Output Directory: `.` (folder frontend); Install Command: kosong.
- Setelah URL backend Render tersedia, **tambahkan rewrite berikut di awal** array `rewrites` pada `frontend/vercel.json`:
  ```json
  {"source": "/api/:path*", "destination": "https://NAMA-BACKEND.onrender.com/api/:path*"}
  ```
- Ganti `NAMA-BACKEND` dengan hostname Render yang nyata, commit perubahan, lalu redeploy Vercel.
- Pastikan `frontend/js/config.js` menggunakan `/api` di domain produksi sehingga browser memakai cookie sesi dari domain frontend.

## 3. Verifikasi
1. Buka `https://NAMA-FRONTEND.vercel.app/api/health.php` (harus mengembalikan JSON dari PHP).
2. Uji register, login, refresh, logout, CRUD course dan task, soft delete, serta pencarian OpenAlex.
3. Uji validasi client/server dan tampilan loading/error.
4. Uji upload/download berkas. **Penting:** disk lokal Render Free tidak persisten; file dapat hilang ketika instance restart/redeploy. Untuk penggunaan permanen, pindahkan upload ke storage persisten.
5. Periksa DevTools Network: API memakai path `/api/...`, tidak ada error 404, 401 tak terduga, atau masalah cookie.

## Catatan
- `composer.lock` mengharuskan PHP 8.2+; Dockerfile memakai PHP 8.2.
- `.env` tidak boleh masuk Git; gunakan dashboard environment variables.
- Jangan menghapus endpoint PHP atau data MongoDB saat membersihkan repo.
- Branch cleanup ini tidak otomatis mendeploy aplikasi dan tidak menyertakan rewrite API final karena URL backend belum tersedia.
