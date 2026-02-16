from fastapi import APIRouter, HTTPException, Header, Query
from typing import Optional, List

from models.schemas import SessionCreate, SessionResponse, PatientStats, MessageResponse
from routers.auth import get_user_from_token
from services.supabase_client import supabase_client, supabase_admin
from services.report_generator import generate_report

router = APIRouter(prefix="/sessions", tags=["Sessions"])


def _get_authenticated_client(authorization: str):
    """
    Return the anon Supabase client configured with the user's JWT
    so that RLS policies are enforced.
    """
    token = authorization.split(" ")[1] if " " in authorization else authorization
    supabase_client.postgrest.auth(token)
    return supabase_client


@router.get("/stats/{patient_id}", response_model=PatientStats)
async def get_patient_stats(
    patient_id: str,
    authorization: Optional[str] = Header(None),
):
    """
    Get aggregated statistics for a patient across all sessions.
    NOTE: This route is defined BEFORE /{session_id} to avoid
    the path parameter matching 'stats' as a session_id.
    """
    user = get_user_from_token(authorization)
    doctor_id = user["id"]

    try:
        client = _get_authenticated_client(authorization)

        # Verify patient belongs to doctor
        patient_check = (
            client.table("patients")
            .select("id")
            .eq("id", patient_id)
            .eq("doctor_id", doctor_id)
            .execute()
        )
        if not patient_check.data:
            raise HTTPException(status_code=404, detail="Patient not found")

        # Fetch all sessions for this patient
        response = (
            client.table("sessions")
            .select("*")
            .eq("patient_id", patient_id)
            .eq("doctor_id", doctor_id)
            .order("session_date", desc=False)
            .execute()
        )

        sessions = response.data or []

        if not sessions:
            return PatientStats(
                total_sessions=0,
                average_accuracy=0.0,
                total_reps=0,
                average_fatigue=0.0,
                average_respiratory_rate=0.0,
                improvement_trend=[],
                exercise_breakdown={},
            )

        total_sessions = len(sessions)
        total_accuracy = sum(s.get("accuracy_score", 0) for s in sessions)
        total_reps = sum(s.get("repetition_count", 0) for s in sessions)
        total_fatigue = sum(s.get("fatigue_score", 0) for s in sessions)
        total_respiratory = sum(s.get("respiratory_rate", 0) for s in sessions)

        average_accuracy = round(total_accuracy / total_sessions, 2)
        average_fatigue = round(total_fatigue / total_sessions, 2)
        average_respiratory_rate = round(total_respiratory / total_sessions, 2)

        # Improvement trend: accuracy scores over time
        improvement_trend = [
            round(s.get("improvement_index", 0), 2) for s in sessions
        ]

        # Exercise type breakdown
        exercise_breakdown = {}
        for s in sessions:
            ex_type = s.get("exercise_type", "unknown")
            exercise_breakdown[ex_type] = exercise_breakdown.get(ex_type, 0) + 1

        return PatientStats(
            total_sessions=total_sessions,
            average_accuracy=average_accuracy,
            total_reps=total_reps,
            average_fatigue=average_fatigue,
            average_respiratory_rate=average_respiratory_rate,
            improvement_trend=improvement_trend,
            exercise_breakdown=exercise_breakdown,
        )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get stats: {str(e)}")


@router.get("", response_model=List[SessionResponse])
async def list_sessions(
    patient_id: Optional[str] = Query(None, description="Filter sessions by patient ID"),
    authorization: Optional[str] = Header(None),
):
    """List sessions, optionally filtered by patient_id."""
    user = get_user_from_token(authorization)
    doctor_id = user["id"]

    try:
        client = _get_authenticated_client(authorization)
        query = (
            client.table("sessions")
            .select("*")
            .eq("doctor_id", doctor_id)
        )

        if patient_id:
            query = query.eq("patient_id", patient_id)

        response = query.order("session_date", desc=True).execute()
        return response.data or []

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch sessions: {str(e)}")


@router.post("", response_model=SessionResponse, status_code=201)
async def create_session(
    session: SessionCreate,
    authorization: Optional[str] = Header(None),
):
    """Create a new session record."""
    user = get_user_from_token(authorization)
    doctor_id = user["id"]

    session_data = session.model_dump(exclude_none=True)
    session_data["doctor_id"] = doctor_id

    # Convert keypoints_log and feedback_log to JSON-serializable format
    if "keypoints_log" in session_data and session_data["keypoints_log"] is not None:
        # Ensure it is a list (Supabase expects JSONB-compatible data)
        session_data["keypoints_log"] = list(session_data["keypoints_log"])
    if "feedback_log" in session_data and session_data["feedback_log"] is not None:
        session_data["feedback_log"] = list(session_data["feedback_log"])

    try:
        client = _get_authenticated_client(authorization)

        # Verify patient belongs to doctor
        patient_check = (
            client.table("patients")
            .select("id")
            .eq("id", session.patient_id)
            .eq("doctor_id", doctor_id)
            .execute()
        )
        if not patient_check.data:
            raise HTTPException(status_code=404, detail="Patient not found or not authorized")

        response = (
            client.table("sessions")
            .insert(session_data)
            .execute()
        )

        if not response.data or len(response.data) == 0:
            raise HTTPException(status_code=400, detail="Failed to create session")

        return response.data[0]

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create session: {str(e)}")


@router.get("/{session_id}", response_model=SessionResponse)
async def get_session(
    session_id: str,
    authorization: Optional[str] = Header(None),
):
    """Get a single session by ID."""
    user = get_user_from_token(authorization)
    doctor_id = user["id"]

    try:
        client = _get_authenticated_client(authorization)
        response = (
            client.table("sessions")
            .select("*")
            .eq("id", session_id)
            .eq("doctor_id", doctor_id)
            .single()
            .execute()
        )

        if not response.data:
            raise HTTPException(status_code=404, detail="Session not found")

        return response.data

    except HTTPException:
        raise
    except Exception as e:
        error_msg = str(e)
        if "0 rows" in error_msg or "not found" in error_msg.lower():
            raise HTTPException(status_code=404, detail="Session not found")
        raise HTTPException(status_code=500, detail=f"Failed to fetch session: {str(e)}")


@router.get("/{session_id}/report", response_model=dict)
async def get_session_report(
    session_id: str,
    authorization: Optional[str] = Header(None),
):
    """Generate a PDF report for a session and return the download URL."""
    user = get_user_from_token(authorization)
    doctor_id = user["id"]

    try:
        client = _get_authenticated_client(authorization)

        # Fetch session
        session_response = (
            client.table("sessions")
            .select("*")
            .eq("id", session_id)
            .eq("doctor_id", doctor_id)
            .single()
            .execute()
        )

        if not session_response.data:
            raise HTTPException(status_code=404, detail="Session not found")

        session_data = session_response.data

        # Fetch patient name
        patient_response = (
            client.table("patients")
            .select("name")
            .eq("id", session_data["patient_id"])
            .single()
            .execute()
        )

        patient_name = "Unknown Patient"
        if patient_response.data:
            patient_name = patient_response.data.get("name", "Unknown Patient")

        # Generate PDF and upload to storage
        report_url = generate_report(
            patient_name=patient_name,
            session_data=session_data,
            doctor_id=doctor_id,
            session_id=session_id,
        )

        if not report_url:
            raise HTTPException(status_code=500, detail="Failed to generate report")

        # Update the session record with the report URL
        try:
            client.table("sessions").update(
                {"report_url": report_url}
            ).eq("id", session_id).execute()
        except Exception:
            # Non-critical: report was generated but URL wasn't saved to session
            pass

        return {"report_url": report_url, "message": "Report generated successfully"}

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate report: {str(e)}")
