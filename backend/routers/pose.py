from fastapi import APIRouter

from models.schemas import PoseAnalysisRequest, PoseAnalysisResponse
from services.angle_calculator import extract_angles
from services.feedback_engine import evaluate_exercise, determine_rep_state

router = APIRouter(prefix="/pose", tags=["Pose Analysis"])


@router.post("/analyze", response_model=PoseAnalysisResponse)
async def analyze_pose(request: PoseAnalysisRequest):
    """
    Analyze a single frame of pose keypoints.

    Accepts 33 MediaPipe Pose landmarks with {x, y, z, visibility} for each.
    Returns calculated joint angles, accuracy score, corrective feedback,
    current repetition state, and fatigue flag.

    This endpoint is stateless. The frontend is responsible for tracking
    rep counts, fatigue history, and session state across frames.
    """
    # Convert Pydantic keypoint models to plain dicts for the calculator
    keypoints_dicts = [
        {"x": kp.x, "y": kp.y, "z": kp.z, "visibility": kp.visibility}
        for kp in request.keypoints
    ]

    # Calculate joint angles from landmarks
    angles = extract_angles(keypoints_dicts)

    # Evaluate exercise-specific form and generate feedback
    evaluation = evaluate_exercise(request.exercise_type, angles)

    # Determine the current repetition state
    rep_state = determine_rep_state(request.exercise_type, angles)

    # Simple fatigue heuristic based on angle deviations:
    # If accuracy is consistently below 50%, the user may be fatigued.
    # Actual fatigue tracking is done on the frontend across multiple frames.
    is_fatigued = evaluation["accuracy_score"] < 50.0

    return PoseAnalysisResponse(
        angles=angles,
        accuracy_score=evaluation["accuracy_score"],
        feedback=evaluation["feedback"],
        rep_state=rep_state,
        is_fatigued=is_fatigued,
    )
