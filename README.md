# EduTrack Hub

EduTrack Hub is a web-based academic task management application built for university coursework. Students can register with their academic profile, manage individual and group tasks, track upcoming deadlines, attach task reference files, submit versioned assignment files, and review submission history.

## Tech Stack

- **Frontend**: React 18, Vite 5, JavaScript (ES Modules), React Router v6, Plain CSS, Native Fetch API
- **Backend**: PHP 8.1+ (Native PHP), PHP Sessions, Composer (`mongodb/mongodb`, `vlucas/phpdotenv`)
- **Database**: MongoDB (`ext-mongodb` PHP extension)

## Project Structure

```text
edu-track-lite/
├── app/
│   ├── Controllers/       # AuthController, CourseController, TaskController
│   ├── Middleware/        # AuthMiddleware (PHP session guard)
│   ├── Models/            # User, Course, Task, TaskFile, Submission
│   └── Services/          # UploadService (10 MB validation & storage)
├── config/
│   ├── cors.php           # CORS & OPTIONS preflight handler for SPA requests
│   └── database.php       # MongoDB client connection via .env
├── database/
│   ├── README.md          # Database overview
│   └── schema.md          # MongoDB collection schemas
├── public/
│   ├── index.php          # PHP entry status page
│   └── api/               # PHP REST endpoints (JSON & multipart FormData)
├── storage/
│   └── uploads/           # Uploaded task attachments and submission files
├── frontend/              # React + Vite SPA (Vercel-ready)
│   ├── src/
│   │   ├── components/    # ProtectedRoute, StatusBadges, ConfirmDialog, StateBlocks
│   │   ├── hooks/         # useAuth, useTheme, useDocumentTitle
│   │   ├── layouts/       # AppLayout, AuthLayout
│   │   ├── pages/         # Login, Register, Dashboard, TaskList, TaskForm, TaskDetail, Profile
│   │   ├── services/      # api.js, auth.js, courses.js, tasks.js
│   │   ├── styles/        # app.css (light & dark themes, responsive layout)
│   │   ├── utils/         # bson.js, validation.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vercel.json
│   └── vite.config.js
├── .env.example
└── composer.json
```

## Local Development Setup

### Prerequisites

1. **PHP 8.1+** with extensions: `mongodb` (`ext-mongodb`), `fileinfo`, `mbstring`, `json`, `session`
2. **Composer** 2.x
3. **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a **MongoDB Atlas** cluster URI
4. **Node.js 18+** and **npm**

### 1. Start MongoDB and Configure Backend

From the `edu-track-lite` directory:

```bash
composer install
cp .env.example .env
```

Edit `.env` to match your MongoDB server:

```env
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DATABASE=eduTracker
FRONTEND_ORIGIN=http://localhost:5173
```

Start the PHP built-in development server with `public` as the document root:

```bash
php -S localhost:8000 -t public
```

Verify the backend connection at `http://localhost:8000/api/health.php`.

### 2. Configure and Run the React Frontend

Open a second terminal in `frontend/`:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

`frontend/.env` configures the PHP API base URL:

```env
VITE_API_BASE_URL=http://localhost:8000/api
```

Open `http://localhost:5173` in your browser.

> Note: Do not place `MONGODB_URI`, database passwords, or backend secrets inside `frontend/.env`. Variables prefixed with `VITE_` are bundled into client-side JavaScript.

### 3. Initializing Indexes & Catalog Courses in MongoDB

EduTrack Hub separates managed catalog courses (`course_type: "catalog"`) from student-created custom courses (`course_type: "custom"`) and tracks enrollments in the `course_members` collection. The Create New Task form loads only your enrolled courses from `GET /api/my_courses.php` and validates active course membership in the backend before creating a task.

Sample catalog courses and indexes are never auto-seeded on server startup. To prepare indexes and insert sample catalog courses safely into your configured `MONGODB_DATABASE`, follow [database/README.md](./database/README.md) (or run `php database/ensure_indexes.php` once).

## Integrated Backend API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health.php` | Verifies API and MongoDB connectivity |
| `POST` | `/api/register.php` | Creates a student user (`name`, `email`, `password`, `student_id`, `program_study`) |
| `POST` | `/api/login.php` | Authenticates user and starts an `HttpOnly` PHP session |
| `POST` | `/api/logout.php` | Destroys the active PHP session and clears session cookie |
| `GET` | `/api/me.php` | Returns active session user (`id`, `name`, `role`) |
| `GET` | `/api/courses.php` | Lists active catalog courses with enrollment status and member counts |
| `GET` | `/api/my_courses.php` | Lists active catalog and custom courses the signed-in student has joined |
| `POST` | `/api/enroll_course.php` | Enrolls the signed-in student in an active catalog course |
| `POST` | `/api/leave_course.php` | Removes the signed-in student from a course (protects custom courses with other active members) |
| `POST` | `/api/create_course.php` | Creates a custom course with a unique invitation `join_code` and registers creator as `owner` |
| `POST` | `/api/join_course.php` | Joins an active custom course using its invitation `join_code` as `student` |
| `GET` | `/api/course_detail.php?id={id}` | Retrieves course details (catalog courses or custom courses where user is an active member) |
| `DELETE` | `/api/course_detail.php?id={id}` | Soft-deletes a custom course when requested by its `owner` and no other active members remain |
| `GET` | `/api/course_members.php?course_id={id}` | Lists active members of a course the signed-in student has joined |
| `GET` | `/api/tasks.php` | Lists user's individual tasks and active group project tasks |
| `POST` | `/api/tasks.php` | Creates an `individual`, `group_main`, or `group_subtask` task |
| `PUT` | `/api/tasks.php?id={id}` | Updates task `title`, `description`, `priority`, and `deadline` |
| `DELETE` | `/api/tasks.php?id={id}` | Soft-deletes a task (`is_deleted: true`) |
| `GET` | `/api/task_detail.php?id={id}` | Retrieves full task document including `attachments` |
| `POST` | `/api/upload_task_file.php` | Uploads a task reference attachment (`FormData`: `task_id`, `file`) |
| `GET` | `/api/download_task_file.php` | Downloads a task reference attachment (`task_id`, `file_id`) |
| `POST` | `/api/submit_task.php` | Submits an assignment version (`FormData`: `task_id`, `answer_text`, `file`) and marks task `done` |
| `GET` | `/api/submission_history.php?task_id={id}` | Lists versioned submissions (`active` and `superseded`) |
| `GET` | `/api/download_submission_file.php` | Downloads a submitted file (`submission_id`, `file_id`) |

## Known Backend Constraints

1. **No Project CRUD Endpoints**: `projects` and `project_members` collections are defined in `database/schema.md` and queried by `Task.php`, but do not yet have PHP endpoints under `public/api/`. Group task creation therefore still requires an existing `project_id` ObjectId. Courses can be listed via `GET /api/courses.php`, while course creation is performed directly in MongoDB.
2. **Group Task Visibility & Permissions**: `Task::findAllForUser()` and `Task::findByIdForUser()` only return `group_main` and `group_subtask` records if the `project_members` collection contains a document with `{ project_id, user_id, status: "active" }`. Editing or deleting a group task requires `role: "leader"` in `project_members`.
3. **Individual-Only File Uploads & Submissions**: `upload_task_file.php`, `submit_task.php`, and `submission_history.php` explicitly check `$task->task_type !== 'individual'` and reject group tasks. The Task Detail view reflects this accurately.
4. **Task Status Transitions**: `TaskController::update()` (`PUT /api/tasks.php`) accepts `title`, `description`, `priority`, and `deadline`, and does not accept `status`. Tasks start as `todo` (Pending) and transition to `done` (Completed) automatically when a submission is uploaded via `POST /api/submit_task.php`.
5. **Session Profile Fields on Reload**: `GET /api/me.php` returns `id`, `name`, and `role` from `$_SESSION`, whereas `POST /api/login.php` also returns `email`, `student_id`, and `program_study`.

## Deploying the Frontend to Vercel

1. Push the repository to GitHub.
2. In Vercel, click **Add New Project** and import the repository.
3. Set **Root Directory** to `frontend`.
4. Confirm build settings:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
5. Configure Environment Variables in Vercel:
   - **Recommended (Same-Origin Proxy via Vercel Rewrites)**:
     Set `VITE_API_BASE_URL=/api` and update `frontend/vercel.json` so `/api/:path*` proxies to your deployed HTTPS PHP server BEFORE the SPA catch-all rewrite:
     ```json
     {
       "rewrites": [
         {
           "source": "/api/:path*",
           "destination": "https://your-php-backend.example.com/api/:path*"
         },
         {
           "source": "/(.*)",
           "destination": "/index.html"
         }
       ]
     }
     ```
     Proxying `/api/*` through the same Vercel domain keeps requests first-party, allowing PHP's existing `SameSite=Lax` session cookie (`PHPSESSID`) to work across all browsers without third-party cookie blocking.
   - **Direct Cross-Origin Alternative**:
     Set `VITE_API_BASE_URL=https://your-php-backend.example.com/api`, set `FRONTEND_ORIGIN=https://your-vercel-app.vercel.app` on the PHP backend, and ensure the PHP backend serves over HTTPS with `SameSite=None; Secure` session cookies (note that Safari and modern mobile browsers block third-party cross-domain cookies by default, so the Vercel `/api/:path*` rewrite approach above is strongly preferred).

## Backend & Database Deployment Requirements

The PHP backend and MongoDB database cannot run on Vercel static/frontend hosting or on a local XAMPP installation:

1. **Database**: Provision a cloud **MongoDB Atlas** cluster (M0 Free Tier works) and set `MONGODB_URI` and `MONGODB_DATABASE` on the PHP host.
2. **PHP Host**: Deploy the root PHP project (`app/`, `config/`, `public/`, `storage/`, `composer.json`) to a Linux VPS or container PaaS (such as Railway, Render Docker, or Fly.io) running PHP 8.1+ with `ext-mongodb` enabled and web server document root pointed to `public/`.
3. **Persistent Upload Storage**: Mount a persistent volume on `storage/uploads/` so files uploaded via `UploadService.php` survive container restarts.
