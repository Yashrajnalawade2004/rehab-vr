/**
 * RehabVR — Exercise Validator Module
 *
 * Client-side angle calculation and exercise validation.  Mirrors the
 * backend logic in services/angle_calculator.py and services/feedback_engine.py
 * so that real-time corrective feedback can be delivered with zero network
 * latency.
 *
 * Exported functions:
 *   calculateAngle(a, b, c)              — degrees at point b
 *   extractAngles(landmarks)             — all relevant joint angles
 *   validateExercise(exerciseType, landmarks) — { angles, accuracy, feedback[] }
 */

// ────────────────────────────────────────────────────────────────────────────
// Vector math helpers
// ────────────────────────────────────────────────────────────────────────────

/**
 * Calculate the angle (in degrees) at point b formed by the vectors b→a and b→c.
 *
 * @param {{x:number, y:number, z:number}} a
 * @param {{x:number, y:number, z:number}} b
 * @param {{x:number, y:number, z:number}} c
 * @returns {number} angle in degrees [0, 180]
 */
function calculateAngle(a, b, c) {
    var ba = { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
    var bc = { x: c.x - b.x, y: c.y - b.y, z: c.z - b.z };

    var dot = ba.x * bc.x + ba.y * bc.y + ba.z * bc.z;
    var magBA = Math.sqrt(ba.x * ba.x + ba.y * ba.y + ba.z * ba.z);
    var magBC = Math.sqrt(bc.x * bc.x + bc.y * bc.y + bc.z * bc.z);

    var cosine = dot / (magBA * magBC + 1e-6);
    cosine = Math.max(-1.0, Math.min(1.0, cosine));

    return (Math.acos(cosine) * 180) / Math.PI;
}

/**
 * Midpoint of two landmarks.
 */
function midpoint(a, b) {
    return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        z: (a.z + b.z) / 2
    };
}

// ────────────────────────────────────────────────────────────────────────────
// Angle extraction from the 33 MediaPipe landmarks
// ────────────────────────────────────────────────────────────────────────────

/**
 * Extract all rehabilitation-relevant angles from the 33-landmark array.
 *
 * Landmark index reference (MediaPipe Pose):
 *   11 left shoulder   12 right shoulder
 *   13 left elbow      14 right elbow
 *   15 left wrist      16 right wrist
 *   23 left hip        24 right hip
 *   25 left knee       26 right knee
 *   27 left ankle      28 right ankle
 *
 * @param {Array} lm — array of 33 landmarks [{x,y,z,visibility},...]
 * @returns {Object} angles dictionary
 */
function extractAngles(lm) {
    var leftKneeAngle  = calculateAngle(lm[23], lm[25], lm[27]);
    var rightKneeAngle = calculateAngle(lm[24], lm[26], lm[28]);
    var leftHipAngle   = calculateAngle(lm[11], lm[23], lm[25]);
    var rightHipAngle  = calculateAngle(lm[12], lm[24], lm[26]);
    var leftShoulderAngle  = calculateAngle(lm[13], lm[11], lm[23]);
    var rightShoulderAngle = calculateAngle(lm[14], lm[12], lm[24]);
    var leftElbowAngle  = calculateAngle(lm[11], lm[13], lm[15]);
    var rightElbowAngle = calculateAngle(lm[12], lm[14], lm[16]);

    // Back tilt — angle between shoulder midpoint → hip midpoint vs vertical
    var shoulderMid = midpoint(lm[11], lm[12]);
    var hipMid      = midpoint(lm[23], lm[24]);
    // Construct a point directly above the hip midpoint (same x/z, y moved up)
    var aboveHip = { x: hipMid.x, y: hipMid.y - 1, z: hipMid.z };
    var backTilt = calculateAngle(shoulderMid, hipMid, aboveHip);

    // Average knee angle (use the more visible side, or simple average)
    var kneeAngle = (leftKneeAngle + rightKneeAngle) / 2;

    // Hip asymmetry (for balance)
    var hipAsymmetry = Math.abs(leftHipAngle - rightHipAngle);

    // Shoulder shift (horizontal distance between shoulder midpoint and hip midpoint)
    var shoulderShift = Math.abs(shoulderMid.x - hipMid.x);

    return {
        leftKneeAngle: leftKneeAngle,
        rightKneeAngle: rightKneeAngle,
        kneeAngle: kneeAngle,
        leftHipAngle: leftHipAngle,
        rightHipAngle: rightHipAngle,
        leftShoulderAngle: leftShoulderAngle,
        rightShoulderAngle: rightShoulderAngle,
        leftElbowAngle: leftElbowAngle,
        rightElbowAngle: rightElbowAngle,
        backTilt: backTilt,
        hipAsymmetry: hipAsymmetry,
        shoulderShift: shoulderShift
    };
}

// ────────────────────────────────────────────────────────────────────────────
// Exercise thresholds — must match backend/services/feedback_engine.py
// ────────────────────────────────────────────────────────────────────────────

var EXERCISE_THRESHOLDS = {

    // ── Squats ──────────────────────────────────────────────────────────
    squats: {
        validate: function (angles) {
            var feedback = [];
            var deductions = 0;

            if (angles.kneeAngle > 140) {
                feedback.push('Bend your knees more');
                deductions += 25;
            } else if (angles.kneeAngle < 60) {
                feedback.push("Don't bend too deep");
                deductions += 20;
            }

            if (angles.backTilt > 20) {
                feedback.push('Keep your back straight');
                deductions += 20;
            }

            // Knee tracking — knees should stay roughly over toes (x axis)
            // Simplified: large back tilt often indicates knee drift
            if (angles.backTilt > 15 && angles.kneeAngle < 120) {
                feedback.push('Keep knees over your toes');
                deductions += 10;
            }

            if (feedback.length === 0) {
                feedback.push('Great form! Keep going');
            }

            var accuracy = Math.max(0, 100 - deductions);
            return { accuracy: accuracy, feedback: feedback };
        }
    },

    // ── Suryanamaskar (Sun Salutation — 12 poses) ──────────────────────
    suryanamaskar: {
        // Define 12 poses with target angle ranges
        poses: [
            { name: 'Pranamasana (Prayer)',        shoulderAngle: [0, 30],   elbowAngle: [60, 100],  hipAngle: [160, 180], kneeAngle: [160, 180] },
            { name: 'Hasta Uttanasana (Raised Arms)', shoulderAngle: [150, 180], elbowAngle: [150, 180], hipAngle: [160, 180], kneeAngle: [160, 180] },
            { name: 'Uttanasana (Forward Bend)',    shoulderAngle: [150, 180], elbowAngle: [150, 180], hipAngle: [30, 80],   kneeAngle: [160, 180] },
            { name: 'Ashwa Sanchalanasana (Lunge)', shoulderAngle: [150, 180], elbowAngle: [150, 180], hipAngle: [80, 140],  kneeAngle: [70, 110]  },
            { name: 'Dandasana (Plank)',            shoulderAngle: [60, 100],  elbowAngle: [150, 180], hipAngle: [160, 180], kneeAngle: [160, 180] },
            { name: 'Ashtanga Namaskara (Eight Limbed)', shoulderAngle: [40, 90], elbowAngle: [60, 100], hipAngle: [140, 180], kneeAngle: [140, 180] },
            { name: 'Bhujangasana (Cobra)',         shoulderAngle: [30, 70],   elbowAngle: [130, 170], hipAngle: [140, 180], kneeAngle: [160, 180] },
            { name: 'Adho Mukha Svanasana (Downward Dog)', shoulderAngle: [150, 180], elbowAngle: [150, 180], hipAngle: [50, 100], kneeAngle: [150, 180] },
            { name: 'Ashwa Sanchalanasana (Lunge)', shoulderAngle: [150, 180], elbowAngle: [150, 180], hipAngle: [80, 140],  kneeAngle: [70, 110]  },
            { name: 'Uttanasana (Forward Bend)',    shoulderAngle: [150, 180], elbowAngle: [150, 180], hipAngle: [30, 80],   kneeAngle: [160, 180] },
            { name: 'Hasta Uttanasana (Raised Arms)', shoulderAngle: [150, 180], elbowAngle: [150, 180], hipAngle: [160, 180], kneeAngle: [160, 180] },
            { name: 'Pranamasana (Prayer)',         shoulderAngle: [0, 30],    elbowAngle: [60, 100],  hipAngle: [160, 180], kneeAngle: [160, 180] }
        ],

        validate: function (angles, currentPoseIndex) {
            var poseIdx = (typeof currentPoseIndex === 'number') ? currentPoseIndex : 0;
            var pose = this.poses[poseIdx];
            var feedback = [];
            var deductions = 0;

            // Check each target range
            var shoulderAvg = (angles.leftShoulderAngle + angles.rightShoulderAngle) / 2;
            var elbowAvg    = (angles.leftElbowAngle + angles.rightElbowAngle) / 2;
            var hipAvg      = (angles.leftHipAngle + angles.rightHipAngle) / 2;

            if (shoulderAvg < pose.shoulderAngle[0] || shoulderAvg > pose.shoulderAngle[1]) {
                var shoulderTarget = (pose.shoulderAngle[0] + pose.shoulderAngle[1]) / 2;
                if (shoulderAvg < shoulderTarget) {
                    feedback.push('Raise your arms more');
                } else {
                    feedback.push('Lower your arms slightly');
                }
                deductions += 15;
            }

            if (elbowAvg < pose.elbowAngle[0] || elbowAvg > pose.elbowAngle[1]) {
                if (elbowAvg < pose.elbowAngle[0]) {
                    feedback.push('Straighten your elbows more');
                } else {
                    feedback.push('Bend your elbows slightly');
                }
                deductions += 10;
            }

            if (hipAvg < pose.hipAngle[0] || hipAvg > pose.hipAngle[1]) {
                if (hipAvg < pose.hipAngle[0]) {
                    feedback.push('Open your hips more');
                } else {
                    feedback.push('Fold deeper at the hips');
                }
                deductions += 15;
            }

            if (angles.kneeAngle < pose.kneeAngle[0] || angles.kneeAngle > pose.kneeAngle[1]) {
                if (angles.kneeAngle < pose.kneeAngle[0]) {
                    feedback.push('Straighten your knees more');
                } else {
                    feedback.push('Bend your knees slightly');
                }
                deductions += 10;
            }

            if (feedback.length === 0) {
                feedback.push('Hold this pose - ' + pose.name);
            } else {
                feedback.unshift('Move to position ' + (poseIdx + 1) + ': ' + pose.name);
            }

            var accuracy = Math.max(0, 100 - deductions);
            return { accuracy: accuracy, feedback: feedback, poseIndex: poseIdx };
        }
    },

    // ── Knee Rehab ──────────────────────────────────────────────────────
    knee_rehab: {
        validate: function (angles) {
            var feedback = [];
            var deductions = 0;

            if (angles.kneeAngle < 160) {
                feedback.push('Straighten your leg more');
                deductions += 20;
            }

            if (angles.kneeAngle > 100 && angles.kneeAngle <= 160) {
                // The patient is somewhere in between — check if they should bend more
                // This condition activates when they are in the bending phase
            }

            // When fully bent, if they haven't bent far enough
            if (angles.kneeAngle > 100) {
                feedback.push('Bend your knee further');
                deductions += 15;
            }

            // Speed check proxy — large frame-to-frame changes would be
            // detected in the RepCounter; here we just evaluate static form
            if (angles.backTilt > 15) {
                feedback.push('Slow down, controlled movement');
                deductions += 10;
            }

            if (feedback.length === 0) {
                feedback.push('Good range of motion!');
            }

            var accuracy = Math.max(0, 100 - deductions);
            return { accuracy: accuracy, feedback: feedback };
        }
    },

    // ── Balance ─────────────────────────────────────────────────────────
    balance: {
        validate: function (angles) {
            var feedback = [];
            var deductions = 0;

            // Shoulder shift (normalized coords: >0.05 is significant leaning)
            if (angles.shoulderShift > 0.05) {
                feedback.push("You're leaning too far");
                deductions += 25;
            }

            if (angles.hipAsymmetry > 10) {
                feedback.push('Level your hips');
                deductions += 20;
            }

            if (feedback.length === 0) {
                feedback.push('Excellent balance!');
            }

            var accuracy = Math.max(0, 100 - deductions);
            return { accuracy: accuracy, feedback: feedback };
        }
    }
};

// ────────────────────────────────────────────────────────────────────────────
// Main validation entry point
// ────────────────────────────────────────────────────────────────────────────

/**
 * Validate the current pose for the given exercise type.
 *
 * @param {string} exerciseType — "squats" | "suryanamaskar" | "knee_rehab" | "balance"
 * @param {Array}  landmarks    — 33-element landmarks array from MediaPipe
 * @param {number} [currentPoseIndex] — (suryanamaskar only) which of the 12 poses
 * @returns {{ angles: Object, accuracy: number, feedback: string[] }}
 */
function validateExercise(exerciseType, landmarks, currentPoseIndex) {
    if (!landmarks || landmarks.length < 33) {
        return { angles: {}, accuracy: 0, feedback: ['No pose detected'] };
    }

    var angles = extractAngles(landmarks);
    var threshold = EXERCISE_THRESHOLDS[exerciseType];

    if (!threshold) {
        return { angles: angles, accuracy: 0, feedback: ['Unknown exercise type: ' + exerciseType] };
    }

    var result;
    if (exerciseType === 'suryanamaskar') {
        result = threshold.validate(angles, currentPoseIndex);
    } else {
        result = threshold.validate(angles);
    }

    return {
        angles: angles,
        accuracy: result.accuracy,
        feedback: result.feedback,
        poseIndex: result.poseIndex
    };
}

// ────────────────────────────────────────────────────────────────────────────
// Suryanamaskar pose matching helper
// ────────────────────────────────────────────────────────────────────────────

/**
 * Determine which of the 12 Suryanamaskar poses best matches the current angles.
 * Returns the index (0-11) with the lowest total angular deviation.
 *
 * @param {Object} angles — angles from extractAngles()
 * @returns {number} bestPoseIndex
 */
function detectSuryanamaskarPose(angles) {
    var poses = EXERCISE_THRESHOLDS.suryanamaskar.poses;
    var shoulderAvg = (angles.leftShoulderAngle + angles.rightShoulderAngle) / 2;
    var elbowAvg    = (angles.leftElbowAngle + angles.rightElbowAngle) / 2;
    var hipAvg      = (angles.leftHipAngle + angles.rightHipAngle) / 2;

    var bestIndex = 0;
    var bestDeviation = Infinity;

    for (var i = 0; i < poses.length; i++) {
        var p = poses[i];
        var shoulderMid = (p.shoulderAngle[0] + p.shoulderAngle[1]) / 2;
        var elbowMid    = (p.elbowAngle[0] + p.elbowAngle[1]) / 2;
        var hipMid      = (p.hipAngle[0] + p.hipAngle[1]) / 2;
        var kneeMid     = (p.kneeAngle[0] + p.kneeAngle[1]) / 2;

        var deviation = Math.abs(shoulderAvg - shoulderMid) +
                        Math.abs(elbowAvg - elbowMid) +
                        Math.abs(hipAvg - hipMid) +
                        Math.abs(angles.kneeAngle - kneeMid);

        if (deviation < bestDeviation) {
            bestDeviation = deviation;
            bestIndex = i;
        }
    }

    return bestIndex;
}

// ── Module export ────────────────────────────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        calculateAngle: calculateAngle,
        extractAngles: extractAngles,
        validateExercise: validateExercise,
        detectSuryanamaskarPose: detectSuryanamaskarPose,
        EXERCISE_THRESHOLDS: EXERCISE_THRESHOLDS
    };
}
