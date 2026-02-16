from fastapi import APIRouter, HTTPException, Header
from typing import Optional, List

from models.schemas import PatientCreate, PatientUpdate, PatientResponse, MessageResponse
from routers.auth import get_user_from_token
from services.supabase_client import supabase_client, supabase_admin

router = APIRouter(prefix="/patients", tags=["Patients"])


def _get_authenticated_client(authorization: str):
    """
    Return the anon Supabase client configured with the user's JWT
    so that RLS policies are enforced.
    """
    token = authorization.split(" ")[1] if " " in authorization else authorization
    supabase_client.postgrest.auth(token)
    return supabase_client


@router.get("", response_model=List[PatientResponse])
async def list_patients(authorization: Optional[str] = Header(None)):
    """List all patients for the logged-in doctor."""
    user = get_user_from_token(authorization)
    doctor_id = user["id"]

    try:
        client = _get_authenticated_client(authorization)
        response = (
            client.table("patients")
            .select("*")
            .eq("doctor_id", doctor_id)
            .order("created_at", desc=True)
            .execute()
        )
        return response.data or []
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch patients: {str(e)}")


@router.post("", response_model=PatientResponse, status_code=201)
async def create_patient(
    patient: PatientCreate,
    authorization: Optional[str] = Header(None),
):
    """Create a new patient. The doctor_id is automatically set from the JWT."""
    user = get_user_from_token(authorization)
    doctor_id = user["id"]

    patient_data = patient.model_dump(exclude_none=True)
    patient_data["doctor_id"] = doctor_id

    try:
        client = _get_authenticated_client(authorization)
        response = (
            client.table("patients")
            .insert(patient_data)
            .execute()
        )

        if not response.data or len(response.data) == 0:
            raise HTTPException(status_code=400, detail="Failed to create patient")

        return response.data[0]
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create patient: {str(e)}")


@router.get("/{patient_id}", response_model=PatientResponse)
async def get_patient(
    patient_id: str,
    authorization: Optional[str] = Header(None),
):
    """Get a single patient by ID."""
    user = get_user_from_token(authorization)
    doctor_id = user["id"]

    try:
        client = _get_authenticated_client(authorization)
        response = (
            client.table("patients")
            .select("*")
            .eq("id", patient_id)
            .eq("doctor_id", doctor_id)
            .single()
            .execute()
        )

        if not response.data:
            raise HTTPException(status_code=404, detail="Patient not found")

        return response.data
    except HTTPException:
        raise
    except Exception as e:
        error_msg = str(e)
        if "0 rows" in error_msg or "not found" in error_msg.lower():
            raise HTTPException(status_code=404, detail="Patient not found")
        raise HTTPException(status_code=500, detail=f"Failed to fetch patient: {str(e)}")


@router.put("/{patient_id}", response_model=PatientResponse)
async def update_patient(
    patient_id: str,
    patient: PatientUpdate,
    authorization: Optional[str] = Header(None),
):
    """Update a patient record."""
    user = get_user_from_token(authorization)
    doctor_id = user["id"]

    update_data = patient.model_dump(exclude_none=True)
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")

    try:
        client = _get_authenticated_client(authorization)
        response = (
            client.table("patients")
            .update(update_data)
            .eq("id", patient_id)
            .eq("doctor_id", doctor_id)
            .execute()
        )

        if not response.data or len(response.data) == 0:
            raise HTTPException(status_code=404, detail="Patient not found or not authorized")

        return response.data[0]
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update patient: {str(e)}")


@router.delete("/{patient_id}", response_model=MessageResponse)
async def delete_patient(
    patient_id: str,
    authorization: Optional[str] = Header(None),
):
    """Delete a patient record."""
    user = get_user_from_token(authorization)
    doctor_id = user["id"]

    try:
        client = _get_authenticated_client(authorization)
        response = (
            client.table("patients")
            .delete()
            .eq("id", patient_id)
            .eq("doctor_id", doctor_id)
            .execute()
        )

        if not response.data or len(response.data) == 0:
            raise HTTPException(status_code=404, detail="Patient not found or not authorized")

        return MessageResponse(message="Patient deleted successfully")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete patient: {str(e)}")
