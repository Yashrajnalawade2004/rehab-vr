from fastapi import APIRouter, HTTPException, Request, Header
from typing import Optional

from models.schemas import AuthSignup, AuthLogin, AuthResponse, MessageResponse
from services.supabase_client import supabase_client, supabase_admin

router = APIRouter(prefix="/auth", tags=["Authentication"])


def get_token_from_header(authorization: Optional[str] = None) -> str:
    """Extract the JWT from the Authorization: Bearer <token> header."""
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization header")
    parts = authorization.split(" ")
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise HTTPException(status_code=401, detail="Invalid Authorization header format. Expected: Bearer <token>")
    return parts[1]


def get_user_from_token(authorization: Optional[str] = None) -> dict:
    """
    Validate the JWT and return the authenticated user object.
    Uses the admin client to verify the token.
    """
    token = get_token_from_header(authorization)
    try:
        user_response = supabase_admin.auth.get_user(token)
        if user_response and user_response.user:
            return {
                "id": str(user_response.user.id),
                "email": user_response.user.email,
                "role": user_response.user.role,
                "created_at": str(user_response.user.created_at) if user_response.user.created_at else None,
            }
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Authentication failed: {str(e)}")


@router.post("/signup", response_model=dict)
async def signup(data: AuthSignup):
    """Register a new doctor account via Supabase Auth (auto-confirmed)."""
    try:
        # Use admin API to create user with email auto-confirmed
        response = supabase_admin.auth.admin.create_user(
            {
                "email": data.email,
                "password": data.password,
                "email_confirm": True,
            }
        )

        if response.user is None:
            raise HTTPException(status_code=400, detail="Signup failed. The email may already be registered.")

        # Now sign in to get tokens
        login_response = supabase_client.auth.sign_in_with_password(
            {
                "email": data.email,
                "password": data.password,
            }
        )

        result = {
            "message": "Account created successfully",
            "user": {
                "id": str(response.user.id),
                "email": response.user.email,
            },
        }

        if login_response.session:
            result["access_token"] = login_response.session.access_token
            result["refresh_token"] = login_response.session.refresh_token

        return result

    except HTTPException:
        raise
    except Exception as e:
        error_msg = str(e)
        if "already been registered" in error_msg.lower() or "already exists" in error_msg.lower():
            raise HTTPException(status_code=400, detail="This email is already registered. Please sign in instead.")
        raise HTTPException(status_code=400, detail=f"Signup failed: {error_msg}")


@router.post("/login", response_model=dict)
async def login(data: AuthLogin):
    """Login a doctor and return access + refresh tokens."""
    try:
        response = supabase_client.auth.sign_in_with_password(
            {
                "email": data.email,
                "password": data.password,
            }
        )

        if response.session is None:
            raise HTTPException(status_code=401, detail="Invalid credentials")

        return {
            "access_token": response.session.access_token,
            "refresh_token": response.session.refresh_token,
            "token_type": "bearer",
            "expires_in": response.session.expires_in,
            "user": {
                "id": str(response.user.id),
                "email": response.user.email,
            },
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Login failed: {str(e)}")


@router.post("/logout", response_model=MessageResponse)
async def logout(authorization: Optional[str] = Header(None)):
    """Logout the current session."""
    token = get_token_from_header(authorization)
    try:
        supabase_admin.auth.admin.sign_out(token)
    except Exception:
        # Even if server-side signout fails, we still tell the client to discard the token
        pass
    return MessageResponse(message="Logged out successfully")


@router.get("/me", response_model=dict)
async def get_current_user(authorization: Optional[str] = Header(None)):
    """Get the current authenticated doctor profile."""
    user = get_user_from_token(authorization)
    return {"user": user}
