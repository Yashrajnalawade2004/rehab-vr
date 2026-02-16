/**
 * RehabVR — Rep Counter Module
 *
 * State-machine-based repetition counter for each supported exercise type.
 *
 * Usage:
 *   var counter = new RepCounter('squats');
 *   // on every frame:
 *   var result = counter.update(angles);
 *   // result = { repCount: 3, currentState: 'STANDING' }
 */

// ────────────────────────────────────────────────────────────────────────────
// State constants
// ────────────────────────────────────────────────────────────────────────────

var SQUAT_STATES    = { STANDING: 'STANDING', SQUATTING: 'SQUATTING' };
var KNEE_STATES     = { EXTENDED: 'EXTENDED', FLEXED: 'FLEXED' };
var BALANCE_STATES  = { UNSTABLE: 'UNSTABLE', HOLDING: 'HOLDING' };
var SURYA_STATES    = { TRANSITIONING: 'TRANSITIONING', HOLDING: 'HOLDING' };

// ────────────────────────────────────────────────────────────────────────────
// RepCounter class
// ────────────────────────────────────────────────────────────────────────────

/**
 * @param {string} exerciseType — "squats" | "knee_rehab" | "balance" | "suryanamaskar"
 * @param {Object} [options]
 * @param {number} [options.balanceHoldSeconds=5]        — seconds to hold for one balance rep
 * @param {number} [options.suryaPoseHoldFrames=15]      — frames to hold each surya pose
 */
function RepCounter(exerciseType, options) {
    this.exerciseType = exerciseType;
    this.repCount = 0;
    this.options = options || {};

    // ── Squats state ────────────────────────────────────────────────────
    if (exerciseType === 'squats') {
        this.state = SQUAT_STATES.STANDING;
    }

    // ── Knee Rehab state ────────────────────────────────────────────────
    if (exerciseType === 'knee_rehab') {
        this.state = KNEE_STATES.EXTENDED;
    }

    // ── Balance state ───────────────────────────────────────────────────
    if (exerciseType === 'balance') {
        this.state = BALANCE_STATES.UNSTABLE;
        this.holdStartTime = null;
        this.balanceHoldSeconds = this.options.balanceHoldSeconds || 5;
    }

    // ── Suryanamaskar state ─────────────────────────────────────────────
    if (exerciseType === 'suryanamaskar') {
        this.state = SURYA_STATES.TRANSITIONING;
        this.currentPoseIndex = 0;
        this.poseHoldFrames = 0;
        this.suryaPoseHoldFrames = this.options.suryaPoseHoldFrames || 15;
    }
}

/**
 * Feed new angle data each frame.
 *
 * @param {Object} angles — output of extractAngles() from exercise-validator.js
 * @returns {{ repCount: number, currentState: string, currentPoseIndex?: number }}
 */
RepCounter.prototype.update = function (angles) {
    switch (this.exerciseType) {
        case 'squats':
            return this._updateSquats(angles);
        case 'knee_rehab':
            return this._updateKneeRehab(angles);
        case 'balance':
            return this._updateBalance(angles);
        case 'suryanamaskar':
            return this._updateSuryanamaskar(angles);
        default:
            return { repCount: this.repCount, currentState: 'UNKNOWN' };
    }
};

/**
 * Reset the counter (e.g. when starting a new session).
 */
RepCounter.prototype.reset = function () {
    this.repCount = 0;

    if (this.exerciseType === 'squats') {
        this.state = SQUAT_STATES.STANDING;
    } else if (this.exerciseType === 'knee_rehab') {
        this.state = KNEE_STATES.EXTENDED;
    } else if (this.exerciseType === 'balance') {
        this.state = BALANCE_STATES.UNSTABLE;
        this.holdStartTime = null;
    } else if (this.exerciseType === 'suryanamaskar') {
        this.state = SURYA_STATES.TRANSITIONING;
        this.currentPoseIndex = 0;
        this.poseHoldFrames = 0;
    }
};

// ────────────────────────────────────────────────────────────────────────────
// Per-exercise state-machine updates
// ────────────────────────────────────────────────────────────────────────────

/**
 * Squats: STANDING (knee > 160) -> SQUATTING (knee < 100) -> STANDING = 1 rep
 */
RepCounter.prototype._updateSquats = function (angles) {
    var knee = angles.kneeAngle;

    if (this.state === SQUAT_STATES.STANDING && knee < 100) {
        this.state = SQUAT_STATES.SQUATTING;
    } else if (this.state === SQUAT_STATES.SQUATTING && knee > 160) {
        this.state = SQUAT_STATES.STANDING;
        this.repCount++;
    }

    return { repCount: this.repCount, currentState: this.state };
};

/**
 * Knee Rehab: EXTENDED (knee > 150) -> FLEXED (knee < 90) -> EXTENDED = 1 rep
 */
RepCounter.prototype._updateKneeRehab = function (angles) {
    var knee = angles.kneeAngle;

    if (this.state === KNEE_STATES.EXTENDED && knee < 90) {
        this.state = KNEE_STATES.FLEXED;
    } else if (this.state === KNEE_STATES.FLEXED && knee > 150) {
        this.state = KNEE_STATES.EXTENDED;
        this.repCount++;
    }

    return { repCount: this.repCount, currentState: this.state };
};

/**
 * Balance: hold stable position (low shoulder shift + low hip asymmetry)
 * for balanceHoldSeconds = 1 rep.
 */
RepCounter.prototype._updateBalance = function (angles) {
    var isStable = angles.shoulderShift < 0.05 && angles.hipAsymmetry < 10;

    if (isStable) {
        if (this.state === BALANCE_STATES.UNSTABLE) {
            // Just became stable — start the timer
            this.state = BALANCE_STATES.HOLDING;
            this.holdStartTime = Date.now();
        } else if (this.state === BALANCE_STATES.HOLDING) {
            var elapsed = (Date.now() - this.holdStartTime) / 1000;
            if (elapsed >= this.balanceHoldSeconds) {
                this.repCount++;
                // Reset hold timer for the next rep
                this.holdStartTime = Date.now();
            }
        }
    } else {
        // Stability lost
        this.state = BALANCE_STATES.UNSTABLE;
        this.holdStartTime = null;
    }

    return { repCount: this.repCount, currentState: this.state };
};

/**
 * Suryanamaskar: sequence through 12 poses.  Each pose must be held for
 * suryaPoseHoldFrames consecutive frames before advancing.  Completing all
 * 12 = 1 rep.
 *
 * Requires `angles` AND assumes the caller also provides the detected pose
 * index via `angles._detectedPoseIndex` (set by app.js after calling
 * detectSuryanamaskarPose).
 */
RepCounter.prototype._updateSuryanamaskar = function (angles) {
    // The detected pose index should be injected into angles by the
    // application loop (app.js calls detectSuryanamaskarPose and puts the
    // result on angles._detectedPoseIndex).
    var detectedPose = (typeof angles._detectedPoseIndex === 'number')
        ? angles._detectedPoseIndex
        : -1;

    if (detectedPose === this.currentPoseIndex) {
        this.poseHoldFrames++;
        this.state = SURYA_STATES.HOLDING;

        if (this.poseHoldFrames >= this.suryaPoseHoldFrames) {
            // Advance to next pose
            this.currentPoseIndex++;
            this.poseHoldFrames = 0;
            this.state = SURYA_STATES.TRANSITIONING;

            if (this.currentPoseIndex >= 12) {
                // Completed full sequence
                this.repCount++;
                this.currentPoseIndex = 0;
            }
        }
    } else {
        // Wrong pose — reset hold counter but stay on current target pose
        this.poseHoldFrames = 0;
        this.state = SURYA_STATES.TRANSITIONING;
    }

    return {
        repCount: this.repCount,
        currentState: this.state,
        currentPoseIndex: this.currentPoseIndex
    };
};

// ── Module export ────────────────────────────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { RepCounter: RepCounter };
}
