# RehabVR API Contract

Base URL: `http://localhost:8000`

All authenticated endpoints require the `Authorization` header:

```
Authorization: Bearer <access_token>
```

---

## Health Check

### GET /health

Returns the service health status.

**Request:**

```
GET /health
```

**Response: 200 OK**

```json
{
  "status": "healthy",
  "service": "rehab-vr-api",
  "version": "1.0.0"
}
```

---

## Authentication

### POST /auth/signup

Register a new doctor account.

**Request:**

```
POST /auth/signup
Content-Type: application/json
```

```json
{
  "email": "doctor@example.com",
  "password": "securepassword123"
}
```

| Field      | Type   | Required | Constraints      |
|------------|--------|----------|------------------|
| `email`    | string | yes      | Valid email       |
| `password` | string | yes      | Minimum 6 chars  |

**Response: 200 OK**

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "v1.MjQ1NjM4...",
  "user": {
    "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "email": "doctor@example.com",
    "created_at": "2025-01-15T10:30:00.000Z"
  }
}
```

**Response: 400 Bad Request**

```json
{
  "detail": "User already registered"
}
```

---

### POST /auth/login

Authenticate an existing doctor.

**Request:**

```
POST /auth/login
Content-Type: application/json
```

```json
{
  "email": "doctor@example.com",
  "password": "securepassword123"
}
```

| Field      | Type   | Required |
|------------|--------|----------|
| `email`    | string | yes      |
| `password` | string | yes      |

**Response: 200 OK**

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "v1.MjQ1NjM4...",
  "user": {
    "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "email": "doctor@example.com",
    "created_at": "2025-01-15T10:30:00.000Z"
  }
}
```

**Response: 401 Unauthorized**

```json
{
  "detail": "Invalid login credentials"
}
```

---

### POST /auth/logout

Log out the current user (invalidates the session on the Supabase side).

**Request:**

```
POST /auth/logout
Authorization: Bearer <access_token>
```

No request body required.

**Response: 200 OK**

```json
{
  "message": "Logged out successfully"
}
```

---

### GET /auth/me

Retrieve the currently authenticated user's profile.

**Request:**

```
GET /auth/me
Authorization: Bearer <access_token>
```

**Response: 200 OK**

```json
{
  "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "email": "doctor@example.com",
  "created_at": "2025-01-15T10:30:00.000Z"
}
```

**Response: 401 Unauthorized**

```json
{
  "detail": "Not authenticated"
}
```

---

## Patients

All patient endpoints require authentication. Doctors can only access their own patients (enforced by Row-Level Security).

### GET /patients

List all patients belonging to the authenticated doctor.

**Request:**

```
GET /patients
Authorization: Bearer <access_token>
```

**Response: 200 OK**

```json
[
  {
    "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "name": "Ramesh Kumar",
    "age": 45,
    "gender": "male",
    "condition": "Post-ACL reconstruction, left knee",
    "medical_notes": "6 weeks post-surgery, cleared for light rehab",
    "contact_phone": "+91-9876543210",
    "contact_email": "ramesh.k@email.com",
    "created_at": "2025-01-20T08:15:00.000Z"
  },
  {
    "id": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
    "name": "Priya Sharma",
    "age": 32,
    "gender": "female",
    "condition": "Lower back pain, postural correction",
    "medical_notes": null,
    "contact_phone": "+91-9123456789",
    "contact_email": null,
    "created_at": "2025-01-22T14:00:00.000Z"
  }
]
```

---

### POST /patients

Create a new patient record.

**Request:**

```
POST /patients
Authorization: Bearer <access_token>
Content-Type: application/json
```

```json
{
  "name": "Ramesh Kumar",
  "age": 45,
  "gender": "male",
  "condition": "Post-ACL reconstruction, left knee",
  "medical_notes": "6 weeks post-surgery, cleared for light rehab",
  "contact_phone": "+91-9876543210",
  "contact_email": "ramesh.k@email.com"
}
```

| Field           | Type   | Required | Constraints                          |
|-----------------|--------|----------|--------------------------------------|
| `name`          | string | yes      | 1-200 characters                     |
| `age`           | int    | yes      | 1-149                                |
| `gender`        | string | no       | One of: `male`, `female`, `other`    |
| `condition`     | string | yes      | 1-500 characters                     |
| `medical_notes` | string | no       | Free text                            |
| `contact_phone` | string | no       | Free text                            |
| `contact_email` | string | no       | Free text                            |

**Response: 201 Created**

```json
{
  "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "name": "Ramesh Kumar",
  "age": 45,
  "gender": "male",
  "condition": "Post-ACL reconstruction, left knee",
  "medical_notes": "6 weeks post-surgery, cleared for light rehab",
  "contact_phone": "+91-9876543210",
  "contact_email": "ramesh.k@email.com",
  "created_at": "2025-01-20T08:15:00.000Z"
}
```

**Response: 422 Unprocessable Entity**

```json
{
  "detail": [
    {
      "loc": ["body", "age"],
      "msg": "Input should be greater than 0",
      "type": "greater_than"
    }
  ]
}
```

---

### GET /patients/{id}

Retrieve a single patient by ID.

**Request:**

```
GET /patients/f47ac10b-58cc-4372-a567-0e02b2c3d479
Authorization: Bearer <access_token>
```

**Response: 200 OK**

```json
{
  "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "name": "Ramesh Kumar",
  "age": 45,
  "gender": "male",
  "condition": "Post-ACL reconstruction, left knee",
  "medical_notes": "6 weeks post-surgery, cleared for light rehab",
  "contact_phone": "+91-9876543210",
  "contact_email": "ramesh.k@email.com",
  "created_at": "2025-01-20T08:15:00.000Z"
}
```

**Response: 404 Not Found**

```json
{
  "detail": "Patient not found"
}
```

---

### PUT /patients/{id}

Update an existing patient. Only include the fields you want to change.

**Request:**

```
PUT /patients/f47ac10b-58cc-4372-a567-0e02b2c3d479
Authorization: Bearer <access_token>
Content-Type: application/json
```

```json
{
  "condition": "Post-ACL reconstruction, progressing to phase 2",
  "medical_notes": "10 weeks post-surgery, good ROM improvement"
}
```

| Field           | Type   | Required | Constraints                          |
|-----------------|--------|----------|--------------------------------------|
| `name`          | string | no       | 1-200 characters                     |
| `age`           | int    | no       | 1-149                                |
| `gender`        | string | no       | One of: `male`, `female`, `other`    |
| `condition`     | string | no       | 1-500 characters                     |
| `medical_notes` | string | no       | Free text                            |
| `contact_phone` | string | no       | Free text                            |
| `contact_email` | string | no       | Free text                            |

**Response: 200 OK**

```json
{
  "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "name": "Ramesh Kumar",
  "age": 45,
  "gender": "male",
  "condition": "Post-ACL reconstruction, progressing to phase 2",
  "medical_notes": "10 weeks post-surgery, good ROM improvement",
  "contact_phone": "+91-9876543210",
  "contact_email": "ramesh.k@email.com",
  "created_at": "2025-01-20T08:15:00.000Z"
}
```

**Response: 404 Not Found**

```json
{
  "detail": "Patient not found"
}
```

---

### DELETE /patients/{id}

Delete a patient and all associated sessions (cascading delete).

**Request:**

```
DELETE /patients/f47ac10b-58cc-4372-a567-0e02b2c3d479
Authorization: Bearer <access_token>
```

**Response: 200 OK**

```json
{
  "message": "Patient deleted successfully"
}
```

**Response: 404 Not Found**

```json
{
  "detail": "Patient not found"
}
```

---

## Sessions

All session endpoints require authentication.

### GET /sessions

List all sessions for the authenticated doctor. Ordered by session date descending.

**Request:**

```
GET /sessions
Authorization: Bearer <access_token>
```

**Response: 200 OK**

```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "patient_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "doctor_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "exercise_type": "squats",
    "accuracy_score": 87.5,
    "repetition_count": 12,
    "fatigue_score": 35.0,
    "respiratory_rate": 22.5,
    "improvement_index": 8.3,
    "duration_seconds": 300,
    "keypoints_log": null,
    "feedback_log": ["Great form! Keep going", "Keep your back straight"],
    "report_url": null,
    "session_date": "2025-02-10T09:30:00.000Z",
    "created_at": "2025-02-10T09:35:00.000Z"
  }
]
```

---

### POST /sessions

Create a new rehabilitation session record.

**Request:**

```
POST /sessions
Authorization: Bearer <access_token>
Content-Type: application/json
```

```json
{
  "patient_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "exercise_type": "squats",
  "accuracy_score": 87.5,
  "repetition_count": 12,
  "fatigue_score": 35.0,
  "respiratory_rate": 22.5,
  "improvement_index": 8.3,
  "duration_seconds": 300,
  "keypoints_log": [
    [{"x": 0.5, "y": 0.3, "z": -0.1, "visibility": 0.99}]
  ],
  "feedback_log": ["Great form! Keep going", "Keep your back straight"]
}
```

| Field              | Type    | Required | Constraints                                          |
|--------------------|---------|----------|------------------------------------------------------|
| `patient_id`       | string  | yes      | Valid UUID of an existing patient                     |
| `exercise_type`    | string  | yes      | One of: `squats`, `suryanamaskar`, `knee_rehab`, `balance` |
| `accuracy_score`   | float   | no       | 0.0 - 100.0 (default: 0.0)                          |
| `repetition_count` | int     | no       | >= 0 (default: 0)                                    |
| `fatigue_score`    | float   | no       | 0.0 - 100.0 (default: 0.0)                          |
| `respiratory_rate` | float   | no       | >= 0.0 (default: 0.0)                               |
| `improvement_index`| float   | no       | Any float (default: 0.0)                             |
| `duration_seconds` | int     | no       | >= 0 (default: 0)                                    |
| `keypoints_log`    | array   | no       | Array of keypoint frame snapshots                    |
| `feedback_log`     | array   | no       | Array of feedback strings                            |

**Response: 201 Created**

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "patient_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "doctor_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "exercise_type": "squats",
  "accuracy_score": 87.5,
  "repetition_count": 12,
  "fatigue_score": 35.0,
  "respiratory_rate": 22.5,
  "improvement_index": 8.3,
  "duration_seconds": 300,
  "keypoints_log": null,
  "feedback_log": ["Great form! Keep going", "Keep your back straight"],
  "report_url": null,
  "session_date": "2025-02-10T09:30:00.000Z",
  "created_at": "2025-02-10T09:35:00.000Z"
}
```

---

### GET /sessions/{id}

Retrieve a single session by ID.

**Request:**

```
GET /sessions/550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer <access_token>
```

**Response: 200 OK**

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "patient_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "doctor_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "exercise_type": "squats",
  "accuracy_score": 87.5,
  "repetition_count": 12,
  "fatigue_score": 35.0,
  "respiratory_rate": 22.5,
  "improvement_index": 8.3,
  "duration_seconds": 300,
  "keypoints_log": null,
  "feedback_log": ["Great form! Keep going", "Keep your back straight"],
  "report_url": null,
  "session_date": "2025-02-10T09:30:00.000Z",
  "created_at": "2025-02-10T09:35:00.000Z"
}
```

**Response: 404 Not Found**

```json
{
  "detail": "Session not found"
}
```

---

### GET /sessions/{id}/report

Generate and download a PDF report for a specific session. The report includes session metrics, accuracy scores, exercise details, and feedback summary.

**Request:**

```
GET /sessions/550e8400-e29b-41d4-a716-446655440000/report
Authorization: Bearer <access_token>
```

**Response: 200 OK**

Returns a PDF file download.

```
Content-Type: application/pdf
Content-Disposition: attachment; filename="session_report_550e8400.pdf"
```

**Response: 404 Not Found**

```json
{
  "detail": "Session not found"
}
```

---

### GET /sessions/stats/{patient_id}

Retrieve aggregated statistics for a specific patient across all their sessions.

**Request:**

```
GET /sessions/stats/f47ac10b-58cc-4372-a567-0e02b2c3d479
Authorization: Bearer <access_token>
```

**Response: 200 OK**

```json
{
  "total_sessions": 15,
  "average_accuracy": 82.3,
  "total_reps": 180,
  "average_fatigue": 42.1,
  "average_respiratory_rate": 20.8,
  "improvement_trend": [65.0, 70.2, 74.5, 78.1, 82.3, 85.0, 87.5],
  "exercise_breakdown": {
    "squats": 6,
    "knee_rehab": 5,
    "suryanamaskar": 3,
    "balance": 1
  }
}
```

| Field                    | Type          | Description                                        |
|--------------------------|---------------|----------------------------------------------------|
| `total_sessions`         | int           | Total number of sessions for this patient          |
| `average_accuracy`       | float         | Mean accuracy score across all sessions            |
| `total_reps`             | int           | Sum of repetition counts across all sessions       |
| `average_fatigue`        | float         | Mean fatigue score across all sessions             |
| `average_respiratory_rate`| float        | Mean respiratory rate across all sessions          |
| `improvement_trend`      | float[]       | Accuracy scores over time (chronological order)    |
| `exercise_breakdown`     | object        | Count of sessions per exercise type                |

**Response: 404 Not Found**

```json
{
  "detail": "Patient not found"
}
```

---

## Pose Analysis

### POST /pose/analyze

Analyze a single frame of pose keypoints and return joint angles, accuracy score, corrective feedback, and repetition state. This endpoint is called in real time during an exercise session.

**Request:**

```
POST /pose/analyze
Content-Type: application/json
```

```json
{
  "exercise_type": "squats",
  "keypoints": [
    {"x": 0.501, "y": 0.172, "z": -0.058, "visibility": 0.99},
    {"x": 0.499, "y": 0.174, "z": -0.061, "visibility": 0.98},
    {"x": 0.508, "y": 0.171, "z": -0.055, "visibility": 0.97},
    {"x": 0.515, "y": 0.170, "z": -0.050, "visibility": 0.96},
    {"x": 0.491, "y": 0.173, "z": -0.056, "visibility": 0.97},
    {"x": 0.484, "y": 0.172, "z": -0.052, "visibility": 0.96},
    {"x": 0.521, "y": 0.178, "z": -0.040, "visibility": 0.95},
    {"x": 0.479, "y": 0.180, "z": -0.042, "visibility": 0.94},
    {"x": 0.530, "y": 0.182, "z": -0.035, "visibility": 0.93},
    {"x": 0.470, "y": 0.184, "z": -0.037, "visibility": 0.92},
    {"x": 0.525, "y": 0.185, "z": -0.032, "visibility": 0.91},
    {"x": 0.580, "y": 0.320, "z": -0.030, "visibility": 0.99},
    {"x": 0.420, "y": 0.322, "z": -0.032, "visibility": 0.98},
    {"x": 0.620, "y": 0.450, "z": -0.020, "visibility": 0.97},
    {"x": 0.380, "y": 0.452, "z": -0.022, "visibility": 0.96},
    {"x": 0.650, "y": 0.580, "z": -0.010, "visibility": 0.95},
    {"x": 0.350, "y": 0.582, "z": -0.012, "visibility": 0.94},
    {"x": 0.660, "y": 0.590, "z": -0.008, "visibility": 0.90},
    {"x": 0.340, "y": 0.592, "z": -0.010, "visibility": 0.89},
    {"x": 0.655, "y": 0.600, "z": -0.005, "visibility": 0.88},
    {"x": 0.345, "y": 0.602, "z": -0.007, "visibility": 0.87},
    {"x": 0.652, "y": 0.595, "z": -0.006, "visibility": 0.86},
    {"x": 0.348, "y": 0.597, "z": -0.008, "visibility": 0.85},
    {"x": 0.560, "y": 0.550, "z": 0.000, "visibility": 0.99},
    {"x": 0.440, "y": 0.552, "z": 0.002, "visibility": 0.98},
    {"x": 0.570, "y": 0.720, "z": 0.010, "visibility": 0.97},
    {"x": 0.430, "y": 0.722, "z": 0.012, "visibility": 0.96},
    {"x": 0.575, "y": 0.890, "z": 0.020, "visibility": 0.95},
    {"x": 0.425, "y": 0.892, "z": 0.022, "visibility": 0.94},
    {"x": 0.580, "y": 0.920, "z": 0.025, "visibility": 0.90},
    {"x": 0.420, "y": 0.922, "z": 0.027, "visibility": 0.89},
    {"x": 0.570, "y": 0.930, "z": 0.030, "visibility": 0.88},
    {"x": 0.430, "y": 0.932, "z": 0.032, "visibility": 0.87}
  ]
}
```

| Field           | Type    | Required | Constraints                                           |
|-----------------|---------|----------|-------------------------------------------------------|
| `exercise_type` | string  | yes      | One of: `squats`, `suryanamaskar`, `knee_rehab`, `balance` |
| `keypoints`     | array   | yes      | Exactly 33 keypoint objects                           |

Each keypoint object:

| Field        | Type  | Required | Constraints          |
|--------------|-------|----------|----------------------|
| `x`          | float | yes      | Normalized coordinate |
| `y`          | float | yes      | Normalized coordinate |
| `z`          | float | yes      | Depth coordinate      |
| `visibility` | float | no       | 0.0 - 1.0            |

**Response: 200 OK**

```json
{
  "angles": {
    "left_knee": 135.42,
    "right_knee": 137.18,
    "left_hip": 120.55,
    "right_hip": 118.90,
    "left_shoulder": 25.30,
    "right_shoulder": 27.15,
    "back_tilt": 12.80
  },
  "accuracy_score": 75.0,
  "feedback": [
    "Bend your knees more",
    "Keep your back straight"
  ],
  "rep_state": "transition",
  "is_fatigued": false
}
```

| Field            | Type     | Description                                                    |
|------------------|----------|----------------------------------------------------------------|
| `angles`         | object   | Calculated joint angles in degrees                             |
| `accuracy_score` | float    | Form accuracy from 0.0 to 100.0                               |
| `feedback`       | string[] | Corrective feedback messages                                   |
| `rep_state`      | string   | One of: `up`, `down`, `hold`, `transition`, `unknown`          |
| `is_fatigued`    | bool     | Whether fatigue indicators are detected                        |

**Response: 422 Unprocessable Entity**

```json
{
  "detail": [
    {
      "loc": ["body", "keypoints"],
      "msg": "List should have at least 33 items after validation, not 20",
      "type": "too_short"
    }
  ]
}
```

---

## Error Response Format

All error responses follow this structure:

**Validation errors (422):**

```json
{
  "detail": [
    {
      "loc": ["body", "field_name"],
      "msg": "Human-readable error message",
      "type": "error_type"
    }
  ]
}
```

**Application errors (400, 401, 404, 500):**

```json
{
  "detail": "Human-readable error message"
}
```

---

## Rate Limits

The API does not enforce rate limits at the application level. Supabase free tier limits apply:

- 500 MB database storage
- 1 GB file storage
- 2 GB bandwidth per month
- 50,000 monthly active users

---

## Authentication Flow Summary

```
1. POST /auth/signup      -->  receive access_token
2. POST /auth/login       -->  receive access_token
3. Use token in header:   Authorization: Bearer <access_token>
4. GET /auth/me           -->  verify token is valid
5. POST /auth/logout      -->  invalidate session
```
