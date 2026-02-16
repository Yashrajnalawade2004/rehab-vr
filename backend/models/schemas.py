from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any


# ---------- Keypoint model ----------

class Keypoint(BaseModel):
    x: float
    y: float
    z: float
    visibility: float = Field(default=0.0, ge=0.0, le=1.0)


# ---------- Patient models ----------

class PatientCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    age: int = Field(..., gt=0, lt=150)
    gender: Optional[str] = Field(None, pattern="^(male|female|other)$")
    condition: str = Field(..., min_length=1, max_length=500)
    medical_notes: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None


class PatientUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    age: Optional[int] = Field(None, gt=0, lt=150)
    gender: Optional[str] = Field(None, pattern="^(male|female|other)$")
    condition: Optional[str] = Field(None, min_length=1, max_length=500)
    medical_notes: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None


class PatientResponse(BaseModel):
    id: str
    name: str
    age: int
    gender: Optional[str] = None
    condition: str
    medical_notes: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    created_at: Optional[str] = None

    model_config = {"from_attributes": True}


# ---------- Session models ----------

class SessionCreate(BaseModel):
    patient_id: str
    exercise_type: str = Field(..., pattern="^(squats|suryanamaskar|knee_rehab|balance)$")
    accuracy_score: float = Field(default=0.0, ge=0.0, le=100.0)
    repetition_count: int = Field(default=0, ge=0)
    fatigue_score: float = Field(default=0.0, ge=0.0, le=100.0)
    respiratory_rate: float = Field(default=0.0, ge=0.0)
    improvement_index: float = Field(default=0.0)
    duration_seconds: int = Field(default=0, ge=0)
    keypoints_log: Optional[List[Any]] = None
    feedback_log: Optional[List[str]] = None


class SessionResponse(BaseModel):
    id: str
    patient_id: str
    doctor_id: str
    exercise_type: str
    accuracy_score: float
    repetition_count: int
    fatigue_score: float
    respiratory_rate: float
    improvement_index: float
    duration_seconds: int
    keypoints_log: Optional[Any] = None
    feedback_log: Optional[Any] = None
    report_url: Optional[str] = None
    session_date: Optional[str] = None
    created_at: Optional[str] = None

    model_config = {"from_attributes": True}


# ---------- Pose analysis models ----------

class PoseAnalysisRequest(BaseModel):
    exercise_type: str = Field(..., pattern="^(squats|suryanamaskar|knee_rehab|balance)$")
    keypoints: List[Keypoint] = Field(..., min_length=33, max_length=33)


class PoseAnalysisResponse(BaseModel):
    angles: Dict[str, float]
    accuracy_score: float
    feedback: List[str]
    rep_state: str
    is_fatigued: bool


# ---------- Auth models ----------

class AuthSignup(BaseModel):
    email: str
    password: str = Field(..., min_length=6)


class AuthLogin(BaseModel):
    email: str
    password: str


class AuthResponse(BaseModel):
    access_token: str
    refresh_token: str
    user: Dict[str, Any]


class MessageResponse(BaseModel):
    message: str


# ---------- Stats model ----------

class PatientStats(BaseModel):
    total_sessions: int
    average_accuracy: float
    total_reps: int
    average_fatigue: float
    average_respiratory_rate: float
    improvement_trend: List[float]
    exercise_breakdown: Dict[str, int]
