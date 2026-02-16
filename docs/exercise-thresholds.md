# Exercise Thresholds Reference

## MediaPipe 33 Landmark Index Reference

| Index | Landmark | Index | Landmark |
|---|---|---|---|
| 0 | Nose | 17 | Left pinky |
| 1 | Left eye inner | 18 | Right pinky |
| 2 | Left eye | 19 | Left index |
| 3 | Left eye outer | 20 | Right index |
| 4 | Right eye inner | 21 | Left thumb |
| 5 | Right eye | 22 | Right thumb |
| 6 | Right eye outer | 23 | Left hip |
| 7 | Left ear | 24 | Right hip |
| 8 | Right ear | 25 | Left knee |
| 9 | Mouth left | 26 | Right knee |
| 10 | Mouth right | 27 | Left ankle |
| 11 | Left shoulder | 28 | Right ankle |
| 12 | Right shoulder | 29 | Left heel |
| 13 | Left elbow | 30 | Right heel |
| 14 | Right elbow | 31 | Left foot index |
| 15 | Left wrist | 32 | Right foot index |
| 16 | Right wrist | | |

## Joint Angle Definitions

Each angle is calculated using three landmarks. The angle is measured at the **middle** point.

| Angle | Point A (Landmark) | Point B (Vertex) | Point C (Landmark) |
|---|---|---|---|
| Left Knee | 23 (Left Hip) | 25 (Left Knee) | 27 (Left Ankle) |
| Right Knee | 24 (Right Hip) | 26 (Right Knee) | 28 (Right Ankle) |
| Left Hip | 11 (Left Shoulder) | 23 (Left Hip) | 25 (Left Knee) |
| Right Hip | 12 (Right Shoulder) | 24 (Right Hip) | 26 (Right Knee) |
| Left Shoulder | 13 (Left Elbow) | 11 (Left Shoulder) | 23 (Left Hip) |
| Right Shoulder | 14 (Right Elbow) | 12 (Right Shoulder) | 24 (Right Hip) |
| Back Tilt | midpoint(11,12) | midpoint(23,24) | Vertical reference |

### Angle Calculation Formula

```
angle = arccos( dot(BA, BC) / (|BA| * |BC|) )
```

Where:
- BA = vector from B to A
- BC = vector from B to C
- Result in degrees (0-180)

### Back Tilt Calculation

The back tilt measures how far the spine deviates from vertical:

```
spine_vector = midpoint(shoulders) - midpoint(hips)
vertical = [0, -1, 0]  (pointing up)
back_tilt = angle between spine_vector and vertical
```

A back tilt of 0° means perfectly upright. Higher values indicate leaning.

---

## Squats

### Angle Thresholds

| Check | Angle | Condition | Feedback | Severity |
|---|---|---|---|---|
| Insufficient bend | Knee (L/R) | > 140° | "Bend your knees more" | Warning |
| Over-bend | Knee (L/R) | < 60° | "Don't bend too deep" | Warning |
| Back posture | Back Tilt | > 20° | "Keep your back straight" | Warning |
| Knee tracking | Knee X vs ankle-hip X | Outside range | "Keep knees over your toes" | Warning |
| Good form | All within range | — | "Great form! Keep going" | Positive |

### Rep Counting State Machine

```
STANDING (knee > 160°)
    ↓ knee decreases
SQUATTING (knee < 100°)
    ↓ knee increases
STANDING (knee > 160°) → +1 REP
```

### Ideal Angle Ranges

| Phase | Knee Angle | Hip Angle | Back Tilt |
|---|---|---|---|
| Standing | 160-180° | 160-180° | 0-5° |
| Half squat | 100-140° | 90-130° | 5-15° |
| Full squat | 60-100° | 50-90° | 10-20° |

---

## Suryanamaskar (Sun Salutation)

### 12 Pose Sequence

| Step | Pose Name | Knee Angle | Hip Angle | Shoulder Angle | Back Tilt |
|---|---|---|---|---|---|
| 1 | Pranamasana (Prayer) | 170-180° | 160-180° | 20-40° | 0-5° |
| 2 | Hasta Uttanasana (Raised Arms) | 170-180° | 160-180° | 160-180° | 10-20° (back) |
| 3 | Uttanasana (Forward Bend) | 160-180° | 30-60° | 40-80° | 0-10° |
| 4 | Ashwa Sanchalanasana (Lunge) | 80-110° (front), 160-180° (back) | 120-160° | 80-120° | 5-15° |
| 5 | Dandasana (Plank) | 160-180° | 160-180° | 60-90° | 0-10° |
| 6 | Ashtanga Namaskara (Eight Limbs) | 80-120° | 100-140° | 40-70° | 10-25° |
| 7 | Bhujangasana (Cobra) | 160-180° | 130-170° | 60-100° | 20-40° (back) |
| 8 | Adho Mukha Svanasana (Down Dog) | 160-180° | 40-70° | 160-180° | 0-10° |
| 9 | Ashwa Sanchalanasana (Lunge) | 80-110° (front), 160-180° (back) | 120-160° | 80-120° | 5-15° |
| 10 | Uttanasana (Forward Bend) | 160-180° | 30-60° | 40-80° | 0-10° |
| 11 | Hasta Uttanasana (Raised Arms) | 170-180° | 160-180° | 160-180° | 10-20° (back) |
| 12 | Pranamasana (Prayer) | 170-180° | 160-180° | 20-40° | 0-5° |

### Rep Counting

One complete sequence of all 12 poses = 1 rep. The system detects the closest matching pose and tracks progression through the sequence.

---

## Knee Rehabilitation

### Angle Thresholds

| Check | Angle | Condition | Feedback | Severity |
|---|---|---|---|---|
| Insufficient extension | Knee | < 160° | "Straighten your leg more" | Warning |
| Insufficient flexion | Knee | > 100° | "Bend your knee further" | Warning |
| Speed check | Rep duration | Too fast | "Slow down, controlled movement" | Warning |
| Good form | Within range | — | "Good range of motion!" | Positive |

### Rep Counting State Machine

```
EXTENDED (knee > 150°)
    ↓ knee decreases
FLEXED (knee < 90°)
    ↓ knee increases
EXTENDED (knee > 150°) → +1 REP
```

### Ideal Angle Ranges

| Phase | Knee Angle |
|---|---|
| Full extension | 150-180° |
| Mid-range | 90-150° |
| Full flexion | 60-90° |

---

## Balance Exercise

### Angle Thresholds

| Check | Measurement | Condition | Feedback | Severity |
|---|---|---|---|---|
| Center of gravity | Shoulder midpoint shift | > threshold | "You're leaning too far" | Warning |
| Hip alignment | Hip angle asymmetry | > 10° | "Level your hips" | Warning |
| Stability | All within range | Hold 5+ seconds | "Excellent balance!" | Positive |

### Rep Counting

Balance reps are time-based: holding a stable position for a configured number of seconds (default: 5 seconds) counts as 1 rep.

### Stability Detection

- Track shoulder midpoint (average of landmarks 11 and 12) over a rolling window
- Calculate standard deviation of X and Y positions
- If std dev < threshold for configured duration → stable

---

## Accuracy Score Calculation

The accuracy score (0-100%) is calculated per-frame:

1. For each tracked angle, compute the deviation from the ideal range
2. If the angle is within the ideal range, that component scores 100%
3. If outside the range, the score decreases proportionally to the deviation
4. The overall accuracy is the weighted average of all component scores

```
per_angle_score = max(0, 100 - deviation_degrees * penalty_factor)
accuracy = mean(all per_angle_scores)
```

The penalty factor varies by exercise and angle importance:
- Knee angle: penalty = 2.0 (critical for squats and knee rehab)
- Back tilt: penalty = 3.0 (important for safety)
- Hip angle: penalty = 1.5
- Shoulder angle: penalty = 1.0

---

## Fatigue Detection

Fatigue is detected by monitoring the decrease in movement speed over time:

1. Record the timestamp of each completed rep
2. Calculate the duration of each rep (time between consecutive rep completions)
3. Compute the rolling average of the last 3 reps
4. Compare to the average of the first 3 reps (baseline)
5. If current rolling average is > 40% slower than baseline → fatigued

```
fatigue_ratio = current_avg_duration / baseline_avg_duration
is_fatigued = fatigue_ratio > 1.4
fatigue_score = min(100, (fatigue_ratio - 1.0) * 250)
```

---

## Respiration Rate Estimation

Breathing rate is estimated by tracking vertical oscillation of the shoulders:

1. Track Y-coordinates of landmarks 11 (left shoulder) and 12 (right shoulder)
2. Average the two Y values per frame
3. Apply a Simple Moving Average filter (window = 10 frames)
4. Detect peaks in the smoothed signal using zero-crossing of the derivative
5. Calculate breaths per minute from the interval between peaks

```
breaths_per_minute = 60 / average_peak_interval_seconds
```

Normal respiratory rate range: 12-20 breaths/minute for adults at rest, 20-40 during exercise.
