/**
 * RehabVR — Fatigue Detector Module
 *
 * Tracks rep timestamps and detects fatigue by comparing the rolling
 * average duration of the last 3 reps to the initial average of the
 * first 3 reps.  If the current window is more than 40 % slower than
 * the baseline, fatigue is flagged.
 *
 * Usage:
 *   var detector = new FatigueDetector();
 *   // Call once each time a rep is completed:
 *   var result = detector.update(Date.now());
 *   // result = { isFatigued: false, fatigueScore: 12.5, avgRepDuration: 2100 }
 */

// ────────────────────────────────────────────────────────────────────────────
// Configuration
// ────────────────────────────────────────────────────────────────────────────

var FATIGUE_THRESHOLD = 0.40;     // 40 % slower → fatigued
var BASELINE_WINDOW   = 3;        // first N reps form the baseline
var ROLLING_WINDOW    = 3;        // last N reps for the rolling average

// ────────────────────────────────────────────────────────────────────────────
// FatigueDetector class
// ────────────────────────────────────────────────────────────────────────────

function FatigueDetector() {
    /** @type {number[]} array of millisecond timestamps, one per completed rep */
    this.repTimestamps = [];

    /** @type {number[]} durations in ms between consecutive reps */
    this.repDurations = [];

    /** @type {number|null} baseline average (ms) computed from the first BASELINE_WINDOW reps */
    this.baselineAvg = null;

    /** @type {boolean} */
    this.isFatigued = false;

    /** @type {number} 0-100 where 0 = fresh, 100 = very fatigued */
    this.fatigueScore = 0;
}

/**
 * Record a new rep completion timestamp and recalculate fatigue metrics.
 *
 * @param {number} timestamp — Date.now() at the moment the rep was completed
 * @returns {{ isFatigued: boolean, fatigueScore: number, avgRepDuration: number }}
 */
FatigueDetector.prototype.update = function (timestamp) {
    this.repTimestamps.push(timestamp);

    // Compute duration since previous rep
    if (this.repTimestamps.length >= 2) {
        var duration = timestamp - this.repTimestamps[this.repTimestamps.length - 2];
        this.repDurations.push(duration);
    }

    // Need at least BASELINE_WINDOW durations to establish baseline
    if (this.repDurations.length < BASELINE_WINDOW) {
        return {
            isFatigued: false,
            fatigueScore: 0,
            avgRepDuration: this._currentAvg()
        };
    }

    // Establish baseline from the first BASELINE_WINDOW durations (computed once)
    if (this.baselineAvg === null) {
        var baselineSum = 0;
        for (var i = 0; i < BASELINE_WINDOW; i++) {
            baselineSum += this.repDurations[i];
        }
        this.baselineAvg = baselineSum / BASELINE_WINDOW;
    }

    // Rolling average of the last ROLLING_WINDOW durations
    var rollingSum = 0;
    var startIdx = Math.max(0, this.repDurations.length - ROLLING_WINDOW);
    var count = this.repDurations.length - startIdx;
    for (var j = startIdx; j < this.repDurations.length; j++) {
        rollingSum += this.repDurations[j];
    }
    var rollingAvg = rollingSum / count;

    // Calculate how much slower (as a ratio) the rolling window is
    var slowdownRatio = (rollingAvg - this.baselineAvg) / this.baselineAvg;
    slowdownRatio = Math.max(0, slowdownRatio);   // negative means faster (no fatigue)

    this.isFatigued = slowdownRatio > FATIGUE_THRESHOLD;

    // Map the slowdown ratio to a 0-100 fatigue score
    // 0 % slowdown  → 0 score
    // 40 % slowdown → 50 score (threshold)
    // 100 % slowdown → 100 score
    this.fatigueScore = Math.min(100, Math.round(slowdownRatio * 100));

    return {
        isFatigued: this.isFatigued,
        fatigueScore: this.fatigueScore,
        avgRepDuration: Math.round(rollingAvg)
    };
};

/**
 * Reset the detector for a new session.
 */
FatigueDetector.prototype.reset = function () {
    this.repTimestamps = [];
    this.repDurations = [];
    this.baselineAvg = null;
    this.isFatigued = false;
    this.fatigueScore = 0;
};

/**
 * Return the average duration across all recorded durations so far (ms),
 * or 0 if there are no durations yet.
 */
FatigueDetector.prototype._currentAvg = function () {
    if (this.repDurations.length === 0) return 0;
    var sum = 0;
    for (var i = 0; i < this.repDurations.length; i++) {
        sum += this.repDurations[i];
    }
    return Math.round(sum / this.repDurations.length);
};

/**
 * Get a snapshot of all metrics without recording a new rep.
 *
 * @returns {{ isFatigued: boolean, fatigueScore: number, avgRepDuration: number, totalReps: number }}
 */
FatigueDetector.prototype.getStatus = function () {
    return {
        isFatigued: this.isFatigued,
        fatigueScore: this.fatigueScore,
        avgRepDuration: this._currentAvg(),
        totalReps: this.repTimestamps.length
    };
};

// ── Module export ────────────────────────────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { FatigueDetector: FatigueDetector };
}
