import numpy as np
from typing import Dict, List


def calculate_angle(a: dict, b: dict, c: dict) -> float:
    """
    Calculate the angle at point b given three 3D points a, b, c.
    Each point is a dict with keys 'x', 'y', 'z'.
    Returns the angle in degrees.
    """
    ba = np.array([a["x"] - b["x"], a["y"] - b["y"], a["z"] - b["z"]])
    bc = np.array([c["x"] - b["x"], c["y"] - b["y"], c["z"] - b["z"]])

    norm_ba = np.linalg.norm(ba)
    norm_bc = np.linalg.norm(bc)

    if norm_ba < 1e-8 or norm_bc < 1e-8:
        return 0.0

    cosine = np.dot(ba, bc) / (norm_ba * norm_bc + 1e-6)
    angle = np.degrees(np.arccos(np.clip(cosine, -1.0, 1.0)))
    return float(angle)


def _midpoint(p1: dict, p2: dict) -> dict:
    """Calculate the midpoint between two 3D points."""
    return {
        "x": (p1["x"] + p2["x"]) / 2.0,
        "y": (p1["y"] + p2["y"]) / 2.0,
        "z": (p1["z"] + p2["z"]) / 2.0,
    }


def _calculate_back_tilt(keypoints: List[dict]) -> float:
    """
    Calculate back tilt angle relative to vertical.
    Uses midpoint of shoulders (11, 12) and midpoint of hips (23, 24).
    Vertical reference is a point directly above the hip midpoint.
    """
    shoulder_mid = _midpoint(keypoints[11], keypoints[12])
    hip_mid = _midpoint(keypoints[23], keypoints[24])

    # Vector from hip midpoint to shoulder midpoint
    spine_vec = np.array([
        shoulder_mid["x"] - hip_mid["x"],
        shoulder_mid["y"] - hip_mid["y"],
        shoulder_mid["z"] - hip_mid["z"],
    ])

    # Vertical reference vector (pointing up; in MediaPipe, y decreases upward)
    vertical = np.array([0.0, -1.0, 0.0])

    norm_spine = np.linalg.norm(spine_vec)
    if norm_spine < 1e-8:
        return 0.0

    cosine = np.dot(spine_vec, vertical) / (norm_spine + 1e-6)
    angle = np.degrees(np.arccos(np.clip(cosine, -1.0, 1.0)))
    return float(angle)


def extract_angles(keypoints: List[dict]) -> Dict[str, float]:
    """
    Extract joint angles from 33 MediaPipe Pose landmarks.

    MediaPipe landmark indices:
      11 = left shoulder,  12 = right shoulder
      13 = left elbow,     14 = right elbow
      23 = left hip,       24 = right hip
      25 = left knee,      26 = right knee
      27 = left ankle,     28 = right ankle

    Returns a dict with the following angle keys:
      left_knee, right_knee, left_hip, right_hip,
      left_shoulder, right_shoulder, back_tilt
    """
    if len(keypoints) < 33:
        raise ValueError(f"Expected 33 keypoints, got {len(keypoints)}")

    angles = {}

    # Left knee angle: hip(23) -> knee(25) -> ankle(27)
    angles["left_knee"] = calculate_angle(
        keypoints[23], keypoints[25], keypoints[27]
    )

    # Right knee angle: hip(24) -> knee(26) -> ankle(28)
    angles["right_knee"] = calculate_angle(
        keypoints[24], keypoints[26], keypoints[28]
    )

    # Left hip angle: shoulder(11) -> hip(23) -> knee(25)
    angles["left_hip"] = calculate_angle(
        keypoints[11], keypoints[23], keypoints[25]
    )

    # Right hip angle: shoulder(12) -> hip(24) -> knee(26)
    angles["right_hip"] = calculate_angle(
        keypoints[12], keypoints[24], keypoints[26]
    )

    # Left shoulder angle: elbow(13) -> shoulder(11) -> hip(23)
    angles["left_shoulder"] = calculate_angle(
        keypoints[13], keypoints[11], keypoints[23]
    )

    # Right shoulder angle: elbow(14) -> shoulder(12) -> hip(24)
    angles["right_shoulder"] = calculate_angle(
        keypoints[14], keypoints[12], keypoints[24]
    )

    # Back tilt relative to vertical
    angles["back_tilt"] = _calculate_back_tilt(keypoints)

    # Round all angles to 2 decimal places
    angles = {k: round(v, 2) for k, v in angles.items()}

    return angles
