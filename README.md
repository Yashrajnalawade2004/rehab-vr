# RehabVR — AI-Powered Affordable Remote Rehabilitation Monitoring System

A low-cost remote physiotherapy monitoring system using Google Cardboard VR, laptop webcam, computer vision (MediaPipe pose detection), a web dashboard for doctors, real-time audio feedback, and Supabase cloud storage.

## Features

- **Real-time Pose Detection** — Webcam-based body tracking using MediaPipe (33 landmarks)
- **Joint Angle Calculation** — Knee, hip, shoulder angles via vector math
- **Exercise Validation** — Posture correctness scoring against ideal angle ranges
- **Repetition Counter** — Auto-counts reps per exercise using state machines
- **Fatigue Detection** — Detects movement speed reduction over time
- **Respiration Rate** — Estimates breathing rate via chest motion tracking
- **Voice Feedback** — Real-time audio corrections using Web Speech API
- **VR Mode** — Stereoscopic Google Cardboard view with holographic trainer avatar
- **Doctor Dashboard** — Patient management, session analytics, PDF reports
- **Session Reports** — Auto-generated PDF summaries uploaded to cloud storage

## Supported Exercises

| Exercise | Description |
|---|---|
| Squats | Lower body strength with knee/back form tracking |
| Suryanamaskar | 12-pose Sun Salutation sequence |
| Knee Rehab | Extension/flexion rehabilitation exercises |
| Balance | Weight shift and stability training |

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML / CSS / JavaScript |
| Backend | Python FastAPI |
| Pose Detection | MediaPipe Pose |
| Database | Supabase (PostgreSQL + Auth + Storage) |
| VR Rendering | A-Frame + Three.js |
| Audio Feedback | Web Speech API |
| Containerization | Docker + Docker Compose |

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌──────────────────┐
│   Frontend       │     │   Dashboard      │     │   VR Module      │
│   (port 3000)    │     │   (port 3001)    │     │   (A-Frame)      │
│                  │     │                  │     │                  │
│  - Pose Detect   │     │  - Patient Mgmt  │     │  - Stereoscopic  │
│  - Exercise Val  │     │  - Session Charts │     │  - Hologram FX   │
│  - Rep Counter   │     │  - PDF Reports   │     │  - Stick Figure  │
│  - Fatigue Det   │     │  - Analytics     │     │  - Animations    │
│  - TTS Feedback  │     │                  │     │                  │
└────────┬─────────┘     └────────┬─────────┘     └──────────────────┘
         │                        │
         │    HTTP / REST API     │
         ▼                        ▼
┌──────────────────────────────────────────┐
│          Backend (FastAPI, port 8000)     │
│                                          │
│  - Auth (Supabase Auth)                  │
│  - Patient CRUD                          │
│  - Session CRUD                          │
│  - Pose Analysis (angle calc + feedback) │
│  - PDF Report Generation (fpdf2)         │
└────────────────────┬─────────────────────┘
                     │
                     ▼
┌──────────────────────────────────────────┐
│          Supabase (Cloud)                │
│                                          │
│  - PostgreSQL (patients, sessions)       │
│  - Auth (doctor accounts, JWT)           │
│  - Storage (PDF reports bucket)          │
│  - Row Level Security (per-doctor)       │
└──────────────────────────────────────────┘
```

## Quick Start

### Prerequisites

- Docker and Docker Compose
- A Supabase account ([free tier](https://supabase.com))

### Setup

1. **Create a Supabase project** at [supabase.com](https://supabase.com)

2. **Run SQL migrations** in the Supabase SQL Editor (in order):
   - `supabase/migrations/001_create_patients.sql`
   - `supabase/migrations/002_create_sessions.sql`
   - `supabase/migrations/003_storage_and_policies.sql`

3. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and fill in your Supabase credentials:
   - `SUPABASE_URL` — Your project URL
   - `SUPABASE_ANON_KEY` — Your anon/public key
   - `SUPABASE_SERVICE_ROLE_KEY` — Your service role key

4. **Build and run:**
   ```bash
   docker-compose up --build
   ```

5. **Access the application:**
   - Patient Frontend: [http://localhost:3000](http://localhost:3000)
   - Doctor Dashboard: [http://localhost:3001](http://localhost:3001)
   - API Documentation: [http://localhost:8000/docs](http://localhost:8000/docs)

6. **Create a doctor account** via the dashboard signup page or API.

## Project Structure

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
│   │   ├── auth.py          # Doctor authentication
│   │   ├── patients.py      # Patient CRUD
│   │   ├── sessions.py      # Session management + reports
│   │   └── pose.py          # Real-time pose analysis
│   ├── services/
│   │   ├── supabase_client.py    # DB client initialization
│   │   ├── angle_calculator.py   # Joint angle math
│   │   ├── feedback_engine.py    # Exercise-specific feedback
│   │   └── report_generator.py   # PDF generation + upload
│   └── models/
│       └── schemas.py        # Pydantic request/response models
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── index.html            # Main patient-facing UI
│   ├── css/
│   │   ├── main.css          # Dark theme styles
│   │   └── vr.css            # VR-specific styles
│   ├── js/
│   │   ├── app.js            # Main application controller
│   │   ├── pose-detector.js  # MediaPipe pose detection
│   │   ├── exercise-validator.js  # Client-side validation
│   │   ├── rep-counter.js    # Rep counting state machine
│   │   ├── fatigue-detector.js    # Fatigue analysis
│   │   ├── respiration.js    # Breathing rate estimation
│   │   ├── tts-feedback.js   # Text-to-speech feedback
│   │   └── api-client.js     # Backend API client
│   ├── vr/
│   │   ├── vr-scene.html     # A-Frame VR scene
│   │   ├── hologram-shader.js # Custom hologram effect
│   │   └── avatar-controller.js  # Animated trainer avatar
│   └── assets/models/        # GLB model files (user-provided)
├── dashboard/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── index.html            # Dashboard shell
│   ├── css/
│   │   └── dashboard.css     # Dashboard styles
│   ├── js/
│   │   ├── dashboard-app.js  # Router and page controller
│   │   ├── charts.js         # Chart.js visualizations
│   │   ├── auth.js           # Authentication handler
│   │   └── api-client.js     # API client for dashboard
│   └── pages/
│       ├── login.html        # Login form
│       ├── patients.html     # Patient list
│       ├── patient-detail.html  # Patient details + charts
│       └── session-detail.html  # Session details
├── supabase/migrations/
│   ├── 001_create_patients.sql
│   ├── 002_create_sessions.sql
│   └── 003_storage_and_policies.sql
└── docs/
    ├── api-contract.md
    ├── exercise-thresholds.md
    └── setup-guide.md
```

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | /auth/signup | Register doctor |
| POST | /auth/login | Login doctor |
| POST | /auth/logout | Logout |
| GET | /auth/me | Current profile |
| GET | /patients | List patients |
| POST | /patients | Create patient |
| GET | /patients/{id} | Get patient |
| PUT | /patients/{id} | Update patient |
| DELETE | /patients/{id} | Delete patient |
| GET | /sessions | List sessions |
| POST | /sessions | Create session |
| GET | /sessions/{id} | Get session |
| GET | /sessions/{id}/report | Generate PDF report |
| GET | /sessions/stats/{patient_id} | Aggregated stats |
| POST | /pose/analyze | Real-time pose analysis |
| GET | /health | Health check |

Full API documentation with request/response examples: [docs/api-contract.md](docs/api-contract.md)

## VR Mode

The VR module provides a stereoscopic view for Google Cardboard:
- Place your phone in a Google Cardboard headset
- Navigate to the VR scene from the exercise selection screen
- A holographic stick-figure trainer demonstrates each exercise
- Real-time HUD overlay shows rep count and feedback
- Supports custom GLB avatar models (place in `frontend/assets/models/`)

## License

MIT License
