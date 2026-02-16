# TASK: Build the complete "RehabVR" project — an AI-Powered Affordable Remote Rehabilitation Monitoring System

You are a team of specialized agents. Execute each phase sequentially. Do NOT skip any file. Write complete, working code — no placeholders, no "TODO", no "implement later". Every file must be production-ready.

---

## PROJECT OVERVIEW

A low-cost remote physiotherapy monitoring system using:
- Google Cardboard VR + Laptop Webcam
- Computer Vision (MediaPipe Pose Detection)
- Web Dashboard for Doctors
- Audio Feedback (Web Speech API)
- Supabase (PostgreSQL + Auth + Storage)
- Docker for local development

**Frontend:** Plain HTML / CSS / JS (NO React, NO frameworks)
**Backend:** Python FastAPI
**Database:** Supabase (PostgreSQL + Auth + Storage + Realtime)
**VR:** A-Frame + Three.js
**Containerization:** Docker + Docker Compose (local dev only, no cloud deployment)

---

## PHASE 1 — PROJECT ARCHITECT (Foundation)

Create the full project structure:

```
rehab-vr/
├── docker-compose.yml
├── .env.example
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── main.py
│   ├── config.py
│   ├── routers/
│   │   ├── __init__.py
│   │   ├── auth.py
│   │   ├── patients.py
│   │   ├── sessions.py
│   │   └── pose.py
│   ├── services/
│   │   ├── __init__.py
│   │   ├── supabase_client.py
│   │   ├── angle_calculator.py
│   │   ├── feedback_engine.py
│   │   └── report_generator.py
│   └── models/
│       ├── __init__.py
│       └── schemas.py
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── index.html
│   ├── css/
│   │   ├── main.css
│   │   └── vr.css
│   ├── js/
│   │   ├── app.js
│   │   ├── pose-detector.js
│   │   ├── exercise-validator.js
│   │   ├── rep-counter.js
│   │   ├── fatigue-detector.js
│   │   ├── respiration.js
│   │   ├── tts-feedback.js
│   │   └── api-client.js
│   ├── vr/
│   │   ├── vr-scene.html
│   │   ├── hologram-shader.js
│   │   └── avatar-controller.js
│   └── assets/
│       └── models/
│           └── .gitkeep
├── dashboard/
│   ├── index.html
│   ├── css/
│   │   └── dashboard.css
│   ├── js/
│   │   ├── dashboard-app.js
│   │   ├── charts.js
│   │   ├── auth.js
│   │   └── api-client.js
│   └── pages/
│       ├── login.html
│       ├── patients.html
│       ├── patient-detail.html
│       └── session-detail.html
├── supabase/
│   └── migrations/
│       ├── 001_create_patients.sql
│       ├── 002_create_sessions.sql
│       └── 003_storage_and_policies.sql
└── docs/
    ├── api-contract.md
    ├── exercise-thresholds.md
    └── setup-guide.md
```

### docker-compose.yml
- Service `backend`: Python FastAPI on port 8000, mounts `./backend` as volume, reads `.env`
- Service `frontend`: Nginx serving `./frontend` on port 3000
- Service `dashboard`: Nginx serving `./dashboard` on port 3001
- Shared Docker network `rehab-network`
- All Supabase credentials via environment variables from `.env`

### .env.example
```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
BACKEND_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000
DASHBOARD_URL=http://localhost:3001
```

### Supabase SQL Migrations

**001_create_patients.sql:**
```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE patients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    age INTEGER NOT NULL CHECK (age > 0 AND age < 150),
    gender TEXT CHECK (gender IN ('male', 'female', 'other')),
    condition TEXT NOT NULL,
    medical_notes TEXT,
    contact_phone TEXT,
    contact_email TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_patients_doctor_id ON patients(doctor_id);
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Doctors see own patients" ON patients FOR SELECT USING (auth.uid() = doctor_id);
CREATE POLICY "Doctors insert own patients" ON patients FOR INSERT WITH CHECK (auth.uid() = doctor_id);
CREATE POLICY "Doctors update own patients" ON patients FOR UPDATE USING (auth.uid() = doctor_id);
CREATE POLICY "Doctors delete own patients" ON patients FOR DELETE USING (auth.uid() = doctor_id);

CREATE OR REPLACE FUNCTION update_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER patients_updated_at BEFORE UPDATE ON patients FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```

**002_create_sessions.sql:**
```sql
CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    exercise_type TEXT NOT NULL CHECK (exercise_type IN ('squats', 'suryanamaskar', 'knee_rehab', 'balance')),
    accuracy_score FLOAT DEFAULT 0 CHECK (accuracy_score >= 0 AND accuracy_score <= 100),
    repetition_count INTEGER DEFAULT 0,
    fatigue_score FLOAT DEFAULT 0 CHECK (fatigue_score >= 0 AND fatigue_score <= 100),
    respiratory_rate FLOAT DEFAULT 0,
    improvement_index FLOAT DEFAULT 0,
    duration_seconds INTEGER DEFAULT 0,
    keypoints_log JSONB,
    feedback_log JSONB,
    report_url TEXT,
    session_date TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sessions_patient_id ON sessions(patient_id);
CREATE INDEX idx_sessions_doctor_id ON sessions(doctor_id);
CREATE INDEX idx_sessions_date ON sessions(session_date DESC);

ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Doctors see own sessions" ON sessions FOR SELECT USING (auth.uid() = doctor_id);
CREATE POLICY "Doctors insert sessions" ON sessions FOR INSERT WITH CHECK (auth.uid() = doctor_id);
CREATE POLICY "Doctors update sessions" ON sessions FOR UPDATE USING (auth.uid() = doctor_id);
```

**003_storage_and_policies.sql:**
```sql
INSERT INTO storage.buckets (id, name, public) VALUES ('reports', 'reports', false);

CREATE POLICY "Doctors upload reports" ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'reports' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Doctors read own reports" ON storage.objects FOR SELECT
    USING (bucket_id = 'reports' AND auth.uid()::text = (storage.foldername(name))[1]);
```

---

## PHASE 2A — BACKEND ENGINEER (FastAPI Server)

### backend/requirements.txt
```
fastapi==0.109.0
uvicorn==0.27.0
supabase==2.3.0
python-dotenv==1.0.0
pydantic==2.5.3
fpdf2==2.7.8
python-multipart==0.0.6
httpx==0.26.0
numpy==1.26.3
```

### backend/config.py
- Load all env vars from `.env`
- Export `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`

### backend/main.py
- FastAPI app with CORS middleware (allow origins: localhost:3000, localhost:3001)
- Include all routers: auth, patients, sessions, pose
- Health check endpoint: `GET /health`

### backend/services/supabase_client.py
- Initialize Supabase client using `supabase-py`
- Export two clients: `supabase_client` (anon key for user-context calls) and `supabase_admin` (service role key for admin operations)

### backend/models/schemas.py
Pydantic models for:
- `PatientCreate(name, age, gender, condition, medical_notes, contact_phone, contact_email)`
- `PatientResponse(id, name, age, gender, condition, medical_notes, contact_phone, contact_email, created_at)`
- `SessionCreate(patient_id, exercise_type, accuracy_score, repetition_count, fatigue_score, respiratory_rate, improvement_index, duration_seconds, keypoints_log, feedback_log)`
- `SessionResponse(all fields including id, report_url, session_date, created_at)`
- `PoseAnalysisRequest(exercise_type, keypoints: list of {x, y, z, visibility} for 33 landmarks)`
- `PoseAnalysisResponse(angles: dict, accuracy_score, feedback: list of strings, rep_state, is_fatigued)`

### backend/routers/auth.py
- `POST /auth/signup` — Register doctor (email, password) via Supabase Auth
- `POST /auth/login` — Login doctor, return access_token + refresh_token
- `POST /auth/logout` — Logout
- `GET /auth/me` — Get current doctor profile
- Extract JWT from `Authorization: Bearer <token>` header for all protected routes

### backend/routers/patients.py (all routes require auth)
- `GET /patients` — List all patients for logged-in doctor
- `POST /patients` — Create patient (auto-set doctor_id from JWT)
- `GET /patients/{patient_id}` — Get single patient
- `PUT /patients/{patient_id}` — Update patient
- `DELETE /patients/{patient_id}` — Delete patient

### backend/routers/sessions.py (all routes require auth)
- `GET /sessions?patient_id={id}` — List sessions for a patient
- `POST /sessions` — Create session record
- `GET /sessions/{session_id}` — Get single session
- `GET /sessions/{session_id}/report` — Generate PDF and return download URL
- `GET /sessions/stats/{patient_id}` — Return aggregated stats (avg accuracy, total reps, improvement trend)

### backend/routers/pose.py
- `POST /pose/analyze` — Accepts `PoseAnalysisRequest`, returns `PoseAnalysisResponse`
  - Calls `angle_calculator.py` to compute joint angles
  - Calls `feedback_engine.py` to generate corrective feedback
  - Stateless — frontend manages rep counting and fatigue tracking

### backend/services/angle_calculator.py
Calculate joint angles using vector math:
```python
import numpy as np

def calculate_angle(a, b, c):
    """Calculate angle at point b given three points a, b, c. Each point is {x, y, z}."""
    ba = np.array([a['x'] - b['x'], a['y'] - b['y'], a['z'] - b['z']])
    bc = np.array([c['x'] - b['x'], c['y'] - b['y'], c['z'] - b['z']])
    cosine = np.dot(ba, bc) / (np.linalg.norm(ba) * np.linalg.norm(bc) + 1e-6)
    angle = np.degrees(np.arccos(np.clip(cosine, -1.0, 1.0)))
    return angle
```

Extract these angles from MediaPipe 33 landmarks:
- **Left knee angle:** landmarks 23 (hip) → 25 (knee) → 27 (ankle)
- **Right knee angle:** landmarks 24 → 26 → 28
- **Left hip angle:** landmarks 11 (shoulder) → 23 (hip) → 25 (knee)
- **Right hip angle:** landmarks 12 → 24 → 26
- **Left shoulder angle:** landmarks 13 (elbow) → 11 (shoulder) → 23 (hip)
- **Right shoulder angle:** landmarks 14 → 12 → 24
- **Back tilt:** Calculate angle between midpoint(11,12) → midpoint(23,24) relative to vertical

### backend/services/feedback_engine.py
Exercise-specific thresholds and feedback messages:

**Squats:**
| Check | Condition | Feedback |
|---|---|---|
| Knee bend | knee_angle > 140° | "Bend your knees more" |
| Knee over-bend | knee_angle < 60° | "Don't bend too deep" |
| Back straight | back_tilt > 20° | "Keep your back straight" |
| Knee tracking | knee_x outside ankle-hip range | "Keep knees over your toes" |
| Good form | all within range | "Great form! Keep going" |

**Suryanamaskar:**
- Define 12 poses with target angle ranges for each step
- Compare current angles to nearest pose step
- Feedback: "Move to position {N}: {pose_name}" or "Hold this pose — {adjustment}"

**Knee Rehab:**
| Check | Condition | Feedback |
|---|---|---|
| Extension | knee_angle < 160° | "Straighten your leg more" |
| Flexion | knee_angle > 100° | "Bend your knee further" |
| Speed | too fast | "Slow down, controlled movement" |

**Balance Exercise:**
| Check | Condition | Feedback |
|---|---|---|
| Center of gravity shift | shoulder midpoint shift > threshold | "You're leaning too far" |
| Hip alignment | hip angle asymmetry > 10° | "Level your hips" |
| Stable | all within range | "Excellent balance!" |

Return: `{ "feedback": ["msg1", "msg2"], "accuracy_score": 85.5 }`

### backend/services/report_generator.py
- Generate PDF using `fpdf2`
- Content: Patient name, date, exercise type, duration, accuracy score, rep count, fatigue score, respiratory rate, improvement index, feedback summary
- Include a simple accuracy bar chart (drawn using fpdf2 shapes)
- Upload PDF to Supabase Storage bucket `reports/{doctor_id}/{session_id}.pdf`
- Return the signed download URL

---

## PHASE 2B — POSE DETECTION & AI ENGINE (Browser-side JS)

### frontend/js/pose-detector.js
- Initialize MediaPipe Pose (use CDN: `@mediapipe/pose`, `@mediapipe/camera_utils`, `@mediapipe/drawing_utils`)
- Start webcam stream
- On each frame: extract 33 landmarks, draw skeleton overlay on canvas
- Export `startPoseDetection(videoElement, canvasElement, onResults)` function
- `onResults` callback receives normalized landmarks array

### frontend/js/exercise-validator.js
- Client-side angle calculation (same math as backend but in JS)
- `calculateAngle(a, b, c)` — returns degrees
- `validateExercise(exerciseType, landmarks)` — returns `{ angles, accuracy, feedback[] }`
- Exercise thresholds (same values as backend):
  - `EXERCISE_THRESHOLDS.squats`, `.suryanamaskar`, `.knee_rehab`, `.balance`
- This runs locally for real-time feedback (no network latency)
- Optionally send to backend `POST /pose/analyze` for server-side validation

### frontend/js/rep-counter.js
- State machine per exercise:
  - Squats: `STANDING (knee>160) → SQUATTING (knee<100) → STANDING = 1 rep`
  - Knee Rehab: `EXTENDED (knee>150) → FLEXED (knee<90) → EXTENDED = 1 rep`
  - Balance: time-based (hold stable for X seconds = 1 rep)
  - Suryanamaskar: sequence through 12 poses = 1 rep
- Export: `RepCounter` class with `.update(angles)` → returns `{ repCount, currentState }`

### frontend/js/fatigue-detector.js
- Track time between reps (rep duration array)
- Calculate rolling average of last 3 reps vs first 3 reps
- If current rep is >40% slower than initial average → flag fatigue
- Export: `FatigueDetector` class with `.update(repTimestamp)` → returns `{ isFatigued, fatigueScore, avgRepDuration }`

### frontend/js/respiration.js
- Track Y-coordinate of landmarks 11 and 12 (shoulders) over time
- Apply simple moving average filter (window = 10 frames)
- Detect peaks in vertical oscillation using zero-crossing
- Calculate breaths per minute from peak intervals
- Export: `RespirationTracker` class with `.update(landmarks)` → returns `{ breathsPerMinute, confidence }`

### frontend/js/tts-feedback.js
- Use Web Speech API (`window.speechSynthesis`)
- Queue feedback messages, speak one at a time
- Cooldown: don't repeat same feedback within 5 seconds
- Export: `speak(message)`, `speakEncouragement()`, `speakCorrection(message)`
- Encouragement phrases: "Great job!", "Keep it up!", "You're doing amazing!", "Almost there!"

### frontend/js/api-client.js
- Base URL from config (default: `http://localhost:8000`)
- Methods:
  - `login(email, password)` → stores token in memory (NOT localStorage)
  - `getPatients()`, `createPatient(data)`, `getPatient(id)`
  - `createSession(data)`, `getSessions(patientId)`, `getSessionReport(sessionId)`
  - `analyzePose(exerciseType, keypoints)` — POST to backend
- Auto-attach `Authorization: Bearer <token>` header
- Handle 401 → redirect to login

### frontend/js/app.js
Main application controller:
- Exercise selection screen → Start session screen → Live exercise screen → Session complete screen
- On start: initialize pose detector, rep counter, fatigue detector, respiration tracker
- On each frame:
  1. Get landmarks from pose detector
  2. Validate exercise → get feedback
  3. Update rep counter
  4. Update fatigue detector
  5. Update respiration tracker
  6. Speak feedback via TTS
  7. Update UI (angles, reps, accuracy, fatigue status, breathing rate)
- On stop: compile session data → POST to `/sessions` → show summary

### frontend/index.html
- Clean, modern UI with dark theme
- Screens (show/hide divs):
  1. **Exercise Selection:** 4 cards (Squats, Suryanamaskar, Knee Rehab, Balance) with icons
  2. **Pre-session:** Patient name input, webcam preview, "Start" button
  3. **Live Session:** Split layout — left: webcam with pose overlay, right: stats panel (reps, accuracy%, fatigue meter, breathing rate, live feedback text)
  4. **Session Complete:** Summary stats, "Save Session" button, "Try Again" button
- Load MediaPipe from CDN
- Responsive design — works on laptop screens

### frontend/css/main.css
- Dark theme (background: #0a0a0f, cards: #1a1a2e, accent: #00d4ff cyan)
- Clean typography, subtle animations
- Responsive grid layout

---

## PHASE 3A — VR MODULE

### frontend/vr/vr-scene.html
- A-Frame scene with stereoscopic VR (for Google Cardboard)
- Load A-Frame from CDN: `https://aframe.io/releases/1.5.0/aframe.min.js`
- Components:
  - 3D environment (simple gym/studio floor with grid)
  - Trainer avatar position (center of scene)
  - Camera rig with stereoscopic setup for Cardboard
  - Ambient lighting + spotlight on avatar
  - HUD overlay showing: current exercise, rep count, feedback text
- Link back to main app

### frontend/vr/hologram-shader.js
- Custom Three.js ShaderMaterial for hologram effect:
  - Semi-transparent (opacity: 0.6)
  - Cyan/blue color (#00d4ff)
  - Rim lighting / Fresnel effect on edges
  - Scanline animation (horizontal lines scrolling up)
  - Subtle pulse/glow animation
- Register as A-Frame component: `hologram-material`

### frontend/vr/avatar-controller.js
- Load GLB avatar model (placeholder path — user provides model later)
- Animation controller:
  - Play exercise animation by name: `squats`, `suryanamaskar`, `knee_rehab`, `balance`
  - Loop animation
  - Sync animation speed with user's rep speed (if available)
- Apply hologram material to avatar mesh
- Register as A-Frame component: `avatar-controller`
- Fallback: If no GLB model, show a simple stick figure made of A-Frame primitives (cylinders for limbs, spheres for joints) with hologram shader applied — this serves as a working demo without needing external model files

---

## PHASE 3B — DOCTOR DASHBOARD

### dashboard/js/auth.js
- Login form handler
- Call backend `POST /auth/login`
- Store token in memory variable (NOT localStorage)
- Redirect to patients page on success
- Redirect to login on 401

### dashboard/js/api-client.js
- Same as frontend api-client but with dashboard-specific endpoints
- `getPatients()`, `getPatient(id)`, `getSessions(patientId)`, `getSession(id)`
- `getPatientStats(patientId)` — fetch aggregated stats
- `downloadReport(sessionId)` — trigger PDF download

### dashboard/js/charts.js
- Use Chart.js (load from CDN)
- `renderAccuracyChart(canvasElement, sessions[])` — line chart: accuracy over time
- `renderRepChart(canvasElement, sessions[])` — bar chart: reps per session
- `renderImprovementChart(canvasElement, sessions[])` — line chart: improvement index trend
- `renderExerciseDistribution(canvasElement, sessions[])` — doughnut chart: exercise type breakdown

### dashboard/js/dashboard-app.js
- Router: handle page navigation via hash (#/patients, #/patient/123, #/session/456)
- Load appropriate page content dynamically

### dashboard/pages/login.html
- Clean login form (email + password)
- Error message display

### dashboard/pages/patients.html
- Table: Patient name, age, condition, last session date, total sessions, avg accuracy
- Search/filter bar
- "Add Patient" button → modal form
- Click row → navigate to patient detail

### dashboard/pages/patient-detail.html
- Patient info card (name, age, condition, notes)
- Stats summary cards (total sessions, avg accuracy, avg fatigue, improvement trend)
- Charts: accuracy over time, rep chart, exercise distribution
- Sessions table: date, exercise, accuracy, reps, fatigue, actions (view, download report)
- Click session → session detail

### dashboard/pages/session-detail.html
- Full session info: date, exercise, duration, all scores
- Accuracy chart for this session (if keypoints_log available, show angle tracking over time)
- Feedback log display
- "Download PDF Report" button

### dashboard/css/dashboard.css
- Professional dark theme matching frontend
- Sidebar navigation (logo, patients, logout)
- Responsive grid for cards and charts
- Table styling with hover effects

### dashboard/index.html
- Main shell: sidebar + content area
- Loads all JS and CSS
- Chart.js from CDN

---

## PHASE 4 — INTEGRATION & DEVOPS

### docker-compose.yml (final)
- 3 services: backend, frontend, dashboard
- Backend: Python 3.11-slim, install requirements, run uvicorn on 0.0.0.0:8000
- Frontend: Nginx:alpine, copy frontend files, serve on port 3000
- Dashboard: Nginx:alpine, copy dashboard files, serve on port 3001
- Shared network
- `.env` file reference

### backend/Dockerfile
```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
```

### frontend/Dockerfile
```dockerfile
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html
```

### frontend/nginx.conf & dashboard/nginx.conf
- Serve static files
- SPA fallback (try_files)
- Gzip compression
- CORS headers for API calls

### docs/setup-guide.md
Complete setup instructions:
1. Create Supabase project (free tier)
2. Run SQL migrations in Supabase SQL editor
3. Copy `.env.example` → `.env` and fill in Supabase credentials
4. Run `docker-compose up --build`
5. Open frontend: http://localhost:3000
6. Open dashboard: http://localhost:3001
7. API docs: http://localhost:8000/docs (FastAPI auto-generated Swagger)

### docs/api-contract.md
- Document every API endpoint with request/response examples

### docs/exercise-thresholds.md
- Document all angle thresholds for each exercise
- Landmark index reference (MediaPipe 33 points)

### README.md
- Project overview, features, tech stack
- Quick start (docker-compose up)
- Screenshots/descriptions of each screen
- Architecture diagram (text-based)
- Contributing guidelines

---

## EXECUTION INSTRUCTIONS

1. Create all directories first
2. Write all files in phase order (Phase 1 → 2A → 2B → 3A → 3B → 4)
3. Every file must be COMPLETE — no stubs, no TODOs, no "add your code here"
4. Use consistent naming: camelCase for JS, snake_case for Python
5. All API calls must have proper error handling
6. All Supabase calls must handle auth token passing
7. Test that `docker-compose up --build` would work (correct paths, correct ports)
8. Total estimated files: ~40 files

BEGIN BUILDING NOW. Start with Phase 1 and proceed through all phases sequentially.