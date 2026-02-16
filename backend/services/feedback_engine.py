from typing import Dict, List, Tuple

# -----------------------------------------------------------------------
#  Suryanamaskar 12-step pose definitions
#  Each step defines target angle ranges: (min, max) in degrees
#  Keys match the angle names from angle_calculator.extract_angles()
# -----------------------------------------------------------------------

SURYA_POSES = [
    {
        "name": "Pranamasana (Prayer Pose)",
        "targets": {
            "left_knee": (165, 180), "right_knee": (165, 180),
            "left_hip": (160, 180), "right_hip": (160, 180),
            "left_shoulder": (0, 30), "right_shoulder": (0, 30),
            "back_tilt": (0, 10),
        },
    },
    {
        "name": "Hasta Uttanasana (Raised Arms)",
        "targets": {
            "left_knee": (165, 180), "right_knee": (165, 180),
            "left_hip": (160, 180), "right_hip": (160, 180),
            "left_shoulder": (160, 180), "right_shoulder": (160, 180),
            "back_tilt": (10, 35),
        },
    },
    {
        "name": "Hasta Padasana (Standing Forward Bend)",
        "targets": {
            "left_knee": (160, 180), "right_knee": (160, 180),
            "left_hip": (30, 70), "right_hip": (30, 70),
            "left_shoulder": (150, 180), "right_shoulder": (150, 180),
            "back_tilt": (60, 100),
        },
    },
    {
        "name": "Ashwa Sanchalanasana (Equestrian Pose)",
        "targets": {
            "left_knee": (80, 110), "right_knee": (150, 180),
            "left_hip": (80, 120), "right_hip": (140, 180),
            "left_shoulder": (130, 180), "right_shoulder": (130, 180),
            "back_tilt": (0, 20),
        },
    },
    {
        "name": "Dandasana (Plank Pose)",
        "targets": {
            "left_knee": (160, 180), "right_knee": (160, 180),
            "left_hip": (160, 180), "right_hip": (160, 180),
            "left_shoulder": (50, 90), "right_shoulder": (50, 90),
            "back_tilt": (40, 70),
        },
    },
    {
        "name": "Ashtanga Namaskara (Eight-Limbed Pose)",
        "targets": {
            "left_knee": (40, 80), "right_knee": (40, 80),
            "left_hip": (100, 140), "right_hip": (100, 140),
            "left_shoulder": (30, 70), "right_shoulder": (30, 70),
            "back_tilt": (30, 60),
        },
    },
    {
        "name": "Bhujangasana (Cobra Pose)",
        "targets": {
            "left_knee": (160, 180), "right_knee": (160, 180),
            "left_hip": (140, 180), "right_hip": (140, 180),
            "left_shoulder": (40, 80), "right_shoulder": (40, 80),
            "back_tilt": (15, 45),
        },
    },
    {
        "name": "Adho Mukha Svanasana (Downward Dog)",
        "targets": {
            "left_knee": (155, 180), "right_knee": (155, 180),
            "left_hip": (40, 80), "right_hip": (40, 80),
            "left_shoulder": (150, 180), "right_shoulder": (150, 180),
            "back_tilt": (40, 70),
        },
    },
    {
        "name": "Ashwa Sanchalanasana (Equestrian Pose - other leg)",
        "targets": {
            "left_knee": (150, 180), "right_knee": (80, 110),
            "left_hip": (140, 180), "right_hip": (80, 120),
            "left_shoulder": (130, 180), "right_shoulder": (130, 180),
            "back_tilt": (0, 20),
        },
    },
    {
        "name": "Hasta Padasana (Standing Forward Bend)",
        "targets": {
            "left_knee": (160, 180), "right_knee": (160, 180),
            "left_hip": (30, 70), "right_hip": (30, 70),
            "left_shoulder": (150, 180), "right_shoulder": (150, 180),
            "back_tilt": (60, 100),
        },
    },
    {
        "name": "Hasta Uttanasana (Raised Arms)",
        "targets": {
            "left_knee": (165, 180), "right_knee": (165, 180),
            "left_hip": (160, 180), "right_hip": (160, 180),
            "left_shoulder": (160, 180), "right_shoulder": (160, 180),
            "back_tilt": (10, 35),
        },
    },
    {
        "name": "Pranamasana (Prayer Pose)",
        "targets": {
            "left_knee": (165, 180), "right_knee": (165, 180),
            "left_hip": (160, 180), "right_hip": (160, 180),
            "left_shoulder": (0, 30), "right_shoulder": (0, 30),
            "back_tilt": (0, 10),
        },
    },
]


def _score_pose_match(angles: Dict[str, float], targets: Dict[str, Tuple[float, float]]) -> float:
    """
    Score how well the current angles match a set of target ranges.
    Returns a value between 0 and 100.
    Lower deviation = higher score.
    """
    if not targets:
        return 0.0

    total_deviation = 0.0
    count = 0

    for angle_name, (lo, hi) in targets.items():
        if angle_name not in angles:
            continue
        val = angles[angle_name]
        if lo <= val <= hi:
            deviation = 0.0
        else:
            deviation = min(abs(val - lo), abs(val - hi))
        total_deviation += deviation
        count += 1

    if count == 0:
        return 0.0

    avg_deviation = total_deviation / count
    # Map deviation to score: 0 deviation = 100, 45+ deviation = 0
    score = max(0.0, 100.0 - (avg_deviation / 45.0) * 100.0)
    return round(score, 1)


def _evaluate_squats(angles: Dict[str, float]) -> Dict:
    """Evaluate squat form and return feedback + accuracy."""
    feedback: List[str] = []
    penalties = 0.0

    avg_knee = (angles.get("left_knee", 180) + angles.get("right_knee", 180)) / 2.0
    back_tilt = angles.get("back_tilt", 0)

    if avg_knee > 140:
        feedback.append("Bend your knees more")
        penalties += 25.0
    elif avg_knee < 60:
        feedback.append("Don't bend too deep")
        penalties += 20.0

    if back_tilt > 20:
        feedback.append("Keep your back straight")
        penalties += 15.0

    # Check knee tracking via hip/knee alignment
    left_hip = angles.get("left_hip", 180)
    right_hip = angles.get("right_hip", 180)
    if abs(left_hip - right_hip) > 15:
        feedback.append("Keep knees over your toes")
        penalties += 10.0

    if not feedback:
        feedback.append("Great form! Keep going")

    accuracy = max(0.0, 100.0 - penalties)
    return {"feedback": feedback, "accuracy_score": round(accuracy, 1)}


def _evaluate_suryanamaskar(angles: Dict[str, float]) -> Dict:
    """
    Evaluate Suryanamaskar by finding the closest matching pose step
    and providing feedback to improve alignment.
    """
    best_score = -1.0
    best_step = 0
    best_pose = SURYA_POSES[0]

    for i, pose in enumerate(SURYA_POSES):
        score = _score_pose_match(angles, pose["targets"])
        if score > best_score:
            best_score = score
            best_step = i + 1
            best_pose = pose

    feedback: List[str] = []

    # Provide specific adjustments for the matched pose
    for angle_name, (lo, hi) in best_pose["targets"].items():
        if angle_name not in angles:
            continue
        val = angles[angle_name]
        if val < lo:
            readable = angle_name.replace("_", " ")
            feedback.append(f"Increase your {readable} angle")
        elif val > hi:
            readable = angle_name.replace("_", " ")
            feedback.append(f"Decrease your {readable} angle")

    if not feedback:
        feedback.append(f"Hold this pose -- {best_pose['name']}")
    else:
        feedback.insert(0, f"Move to position {best_step}: {best_pose['name']}")

    # Limit feedback to 4 messages to avoid overwhelming the user
    feedback = feedback[:4]

    return {"feedback": feedback, "accuracy_score": round(best_score, 1)}


def _evaluate_knee_rehab(angles: Dict[str, float]) -> Dict:
    """Evaluate knee rehabilitation exercise form."""
    feedback: List[str] = []
    penalties = 0.0

    avg_knee = (angles.get("left_knee", 180) + angles.get("right_knee", 180)) / 2.0

    if avg_knee < 160 and avg_knee > 100:
        # Knee is in a middle range -- give extension cue
        feedback.append("Straighten your leg more")
        penalties += 20.0
    elif avg_knee >= 160:
        # Knee is mostly straight -- encourage bending
        feedback.append("Bend your knee further")
        penalties += 15.0
    elif avg_knee <= 100:
        # Good flexion, no issue
        pass

    # Check for asymmetry between left and right knee
    left_knee = angles.get("left_knee", 180)
    right_knee = angles.get("right_knee", 180)
    if abs(left_knee - right_knee) > 20:
        feedback.append("Try to keep both legs moving evenly")
        penalties += 10.0

    if not feedback:
        feedback.append("Good range of motion, keep going")

    accuracy = max(0.0, 100.0 - penalties)
    return {"feedback": feedback, "accuracy_score": round(accuracy, 1)}


def _evaluate_balance(angles: Dict[str, float]) -> Dict:
    """Evaluate balance exercise form."""
    feedback: List[str] = []
    penalties = 0.0

    back_tilt = angles.get("back_tilt", 0)
    left_hip = angles.get("left_hip", 180)
    right_hip = angles.get("right_hip", 180)
    left_shoulder = angles.get("left_shoulder", 0)
    right_shoulder = angles.get("right_shoulder", 0)

    # Check center of gravity shift via back tilt / shoulder midpoint
    if back_tilt > 15:
        feedback.append("You're leaning too far")
        penalties += 25.0

    # Check hip asymmetry
    hip_diff = abs(left_hip - right_hip)
    if hip_diff > 10:
        feedback.append("Level your hips")
        penalties += 20.0

    # Check shoulder asymmetry as indicator of lean
    shoulder_diff = abs(left_shoulder - right_shoulder)
    if shoulder_diff > 15:
        feedback.append("Keep your shoulders level")
        penalties += 10.0

    if not feedback:
        feedback.append("Excellent balance!")

    accuracy = max(0.0, 100.0 - penalties)
    return {"feedback": feedback, "accuracy_score": round(accuracy, 1)}


def evaluate_exercise(exercise_type: str, angles: Dict[str, float]) -> Dict:
    """
    Evaluate exercise form based on calculated joint angles.

    Args:
        exercise_type: One of 'squats', 'suryanamaskar', 'knee_rehab', 'balance'
        angles: Dict of joint angle names to degree values

    Returns:
        Dict with 'feedback' (list of strings) and 'accuracy_score' (float 0-100)
    """
    evaluators = {
        "squats": _evaluate_squats,
        "suryanamaskar": _evaluate_suryanamaskar,
        "knee_rehab": _evaluate_knee_rehab,
        "balance": _evaluate_balance,
    }

    evaluator = evaluators.get(exercise_type)
    if evaluator is None:
        return {
            "feedback": [f"Unknown exercise type: {exercise_type}"],
            "accuracy_score": 0.0,
        }

    return evaluator(angles)


def determine_rep_state(exercise_type: str, angles: Dict[str, float]) -> str:
    """
    Determine the current repetition state based on exercise type and angles.
    This is stateless -- it returns the instantaneous pose state.
    The frontend uses state transitions to count reps.

    Returns one of: 'up', 'down', 'hold', 'transition', 'unknown'
    """
    avg_knee = (angles.get("left_knee", 180) + angles.get("right_knee", 180)) / 2.0

    if exercise_type == "squats":
        if avg_knee > 160:
            return "up"
        elif avg_knee < 100:
            return "down"
        else:
            return "transition"

    elif exercise_type == "knee_rehab":
        if avg_knee > 150:
            return "up"
        elif avg_knee < 90:
            return "down"
        else:
            return "transition"

    elif exercise_type == "balance":
        back_tilt = angles.get("back_tilt", 0)
        hip_diff = abs(angles.get("left_hip", 0) - angles.get("right_hip", 0))
        if back_tilt < 10 and hip_diff < 8:
            return "hold"
        else:
            return "transition"

    elif exercise_type == "suryanamaskar":
        # Find the best matching pose step
        best_score = -1.0
        for pose in SURYA_POSES:
            score = _score_pose_match(angles, pose["targets"])
            if score > best_score:
                best_score = score
        if best_score > 70:
            return "hold"
        else:
            return "transition"

    return "unknown"
