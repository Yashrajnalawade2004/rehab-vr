# RehabVR Setup Guide

Complete instructions for setting up and running the RehabVR project locally.

---

## 1. Prerequisites

Before you begin, ensure the following are installed on your machine:

| Tool             | Version   | Download                                          |
|------------------|-----------|---------------------------------------------------|
| Docker           | 20.10+    | https://docs.docker.com/get-docker/               |
| Docker Compose   | 2.0+      | Included with Docker Desktop                      |
| Git              | 2.30+     | https://git-scm.com/downloads                     |
| Web browser      | Latest    | Chrome or Edge recommended (WebXR / MediaPipe)    |

You will also need a **Supabase account** (the free tier is sufficient):

- Sign up at https://supabase.com

---

## 2. Create a Supabase Project

1. Log in to the Supabase dashboard at https://app.supabase.com.
2. Click **New Project**.
3. Choose an organization (or create one).
4. Enter a project name, e.g. `rehab-vr`.
5. Set a strong database password and save it somewhere safe.
6. Select the region closest to you.
7. Click **Create new project** and wait for provisioning to complete.

Once the project is ready, navigate to **Settings > API** and note down:

- **Project URL** (e.g. `https://abcdefghij.supabase.co`)
- **anon / public key** (starts with `eyJ...`)
- **service_role key** (starts with `eyJ...`)

---

## 3. Run SQL Migrations

Open the **SQL Editor** in your Supabase dashboard (left sidebar) and execute the following migration files **in order**. Each file is located in `supabase/migrations/`.

### Migration 001 -- Create Patients Table

Open `supabase/migrations/001_create_patients.sql` and run the entire contents in the SQL Editor. This creates:

- The `patients` table with columns: `id`, `doctor_id`, `name`, `age`, `gender`, `condition`, `medical_notes`, `contact_phone`, `contact_email`, `created_at`, `updated_at`.
- An index on `doctor_id`.
- Row-Level Security policies so each doctor can only access their own patients.
- A trigger to auto-update the `updated_at` timestamp.

### Migration 002 -- Create Sessions Table

Open `supabase/migrations/002_create_sessions.sql` and run it. This creates:

- The `sessions` table with columns: `id`, `patient_id`, `doctor_id`, `exercise_type`, `accuracy_score`, `repetition_count`, `fatigue_score`, `respiratory_rate`, `improvement_index`, `duration_seconds`, `keypoints_log`, `feedback_log`, `report_url`, `session_date`, `created_at`.
- Indexes on `patient_id`, `doctor_id`, and `session_date`.
- Row-Level Security policies for doctor-scoped access.

### Migration 003 -- Storage and Policies

Open `supabase/migrations/003_storage_and_policies.sql` and run it. This creates:

- A private storage bucket named `reports` for PDF session reports.
- Policies allowing doctors to upload reports into their own folder and read their own reports.

---

## 4. Configure Environment Variables

From the project root, copy the example environment file and fill in your Supabase credentials:

```bash
cp .env.example .env
```

Edit `.env` with your values:

```
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
BACKEND_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000
DASHBOARD_URL=http://localhost:3001
```

| Variable                   | Description                                  |
|----------------------------|----------------------------------------------|
| `SUPABASE_URL`             | Your Supabase project URL                    |
| `SUPABASE_ANON_KEY`        | Public anonymous key from Supabase Settings  |
| `SUPABASE_SERVICE_ROLE_KEY`| Service role key (keep secret, server only)  |
| `BACKEND_URL`              | Backend API base URL                         |
| `FRONTEND_URL`             | Frontend app URL                             |
| `DASHBOARD_URL`            | Dashboard app URL                            |

---

## 5. Build and Run with Docker Compose

From the project root directory:

```bash
docker-compose up --build
```

This will:

1. Build the **backend** image (Python 3.11 + FastAPI + Uvicorn).
2. Build the **frontend** image (Nginx serving static files).
3. Build the **dashboard** image (Nginx serving static files).
4. Start all three services on the `rehab-network` bridge network.

To run in detached mode (background):

```bash
docker-compose up --build -d
```

To stop all services:

```bash
docker-compose down
```

To rebuild a single service:

```bash
docker-compose up --build backend
```

---

## 6. Access Points

Once all containers are running, open your browser and navigate to:

| Service    | URL                            | Description                           |
|------------|--------------------------------|---------------------------------------|
| Frontend   | http://localhost:3000           | Patient-facing exercise interface      |
| Dashboard  | http://localhost:3001           | Doctor dashboard for analytics         |
| API Docs   | http://localhost:8000/docs      | Swagger UI (interactive API explorer)  |
| API ReDoc  | http://localhost:8000/redoc     | ReDoc API documentation                |
| Health     | http://localhost:8000/health    | Service health check endpoint          |

---

## 7. Create a Doctor Account

1. Open the Swagger UI at http://localhost:8000/docs.
2. Expand **POST /auth/signup**.
3. Click **Try it out** and enter:

```json
{
  "email": "doctor@example.com",
  "password": "securepassword123"
}
```

4. Click **Execute**. You will receive an access token in the response.
5. Use the access token in the **Authorize** button (top right of Swagger UI) by entering: `Bearer <your-access-token>`.
6. You can now create patients, start sessions, and use all authenticated endpoints.

Alternatively, sign up through the frontend interface at http://localhost:3000 if a signup page is available.

---

## 8. Troubleshooting

### Docker containers fail to start

```bash
# Check container logs
docker-compose logs backend
docker-compose logs frontend
docker-compose logs dashboard

# Verify all containers are running
docker-compose ps
```

### Backend exits with "SUPABASE_URL environment variable is not set"

- Ensure your `.env` file exists in the project root (not inside `backend/`).
- Ensure the `.env` file contains valid values for all three Supabase variables.
- Ensure there are no extra spaces or quotes around the values.

### Port already in use

If port 8000, 3000, or 3001 is already in use by another process:

```bash
# Find the process using the port (Linux/macOS)
lsof -i :8000

# Kill it
kill -9 <PID>

# Or change the port in docker-compose.yml
# e.g. "8001:8000" to map to host port 8001 instead
```

### CORS errors in the browser console

- The backend allows origins `http://localhost:3000` and `http://localhost:3001`.
- If you are accessing from a different host or port, update the `origins` list in `backend/main.py`.

### MediaPipe / webcam not working

- Ensure you are using **Chrome** or **Edge** (latest version).
- Grant camera permissions when the browser prompts you.
- MediaPipe requires HTTPS in production. For local development, `localhost` is treated as a secure context.
- If using WSL2, ensure the browser is running on the Windows host, not inside WSL.

### Database tables not found

- Verify all three SQL migrations were executed in order in the Supabase SQL Editor.
- Check the Supabase Table Editor to confirm `patients` and `sessions` tables exist.
- Ensure the `reports` storage bucket was created (check Storage in Supabase dashboard).

### Hot reload not working on backend

- The backend volume mount (`./backend:/app`) enables hot reload via Uvicorn's `--reload` flag.
- On Windows/WSL2, file change events may be delayed. Save the file again or restart the container.

### Resetting the database

To drop all data and re-run migrations:

1. Go to the Supabase SQL Editor.
2. Run:
   ```sql
   DROP TABLE IF EXISTS sessions CASCADE;
   DROP TABLE IF EXISTS patients CASCADE;
   ```
3. Re-run all three migration files in order.

---

## 9. Development Workflow

- **Backend changes**: Edit files in `backend/`. Uvicorn auto-reloads on save.
- **Frontend changes**: Edit files in `frontend/`. Rebuild the container with `docker-compose up --build frontend` or mount as a volume for live editing.
- **Dashboard changes**: Same as frontend, but in the `dashboard/` directory.
- **API testing**: Use the Swagger UI at http://localhost:8000/docs or tools like `curl` / Postman.
