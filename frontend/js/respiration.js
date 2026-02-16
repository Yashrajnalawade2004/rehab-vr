/**
 * RehabVR — Respiration Tracker Module
 *
 * Estimates breathing rate by tracking the vertical (Y) oscillation of the
 * shoulder landmarks (indices 11 and 12).  A simple moving-average filter
 * smooths the signal and zero-crossing detection counts breath cycles.
 *
 * Usage:
 *   var tracker = new RespirationTracker();
 *   // on every frame:
 *   var result = tracker.update(landmarks);
 *   // result = { breathsPerMinute: 16.2, confidence: 0.85 }
 */

// ────────────────────────────────────────────────────────────────────────────
// Configuration
// ────────────────────────────────────────────────────────────────────────────

var SMA_WINDOW       = 10;    // simple moving average window (frames)
var MIN_SAMPLES      = 60;    // minimum frames before we report a BPM value
var PEAK_HISTORY_MAX = 30;    // max number of peak intervals to keep
var CONFIDENCE_MIN_PEAKS = 3; // need at least this many peaks for decent confidence

// ────────────────────────────────────────────────────────────────────────────
// RespirationTracker class
// ────────────────────────────────────────────────────────────────────────────

function RespirationTracker() {
    /** Raw shoulder-Y samples (average of landmarks 11 & 12) */
    this.rawSamples = [];

    /** Smoothed (SMA-filtered) samples */
    this.smoothedSamples = [];

    /** Timestamps (ms) corresponding to each sample */
    this.timestamps = [];

    /** Timestamps of detected peaks */
    this.peakTimestamps = [];

    /** Previous value of the derivative sign (for zero-crossing detection) */
    this.prevDerivSign = 0;

    /** Calculated breaths per minute */
    this.breathsPerMinute = 0;

    /** Confidence score 0-1 */
    this.confidence = 0;
}

/**
 * Feed the latest frame's landmarks and return the current respiration estimate.
 *
 * @param {Array<{x:number,y:number,z:number,visibility:number}>} landmarks — 33 elements
 * @returns {{ breathsPerMinute: number, confidence: number }}
 */
RespirationTracker.prototype.update = function (landmarks) {
    if (!landmarks || landmarks.length < 33) {
        return { breathsPerMinute: this.breathsPerMinute, confidence: 0 };
    }

    var now = Date.now();

    // Average Y of left shoulder (11) and right shoulder (12)
    var shoulderY = (landmarks[11].y + landmarks[12].y) / 2;

    this.rawSamples.push(shoulderY);
    this.timestamps.push(now);

    // ── Simple Moving Average filter ────────────────────────────────────
    var smoothed = this._sma(this.rawSamples, SMA_WINDOW);
    this.smoothedSamples.push(smoothed);

    // Need enough samples for derivative-based detection
    if (this.smoothedSamples.length < 3) {
        return { breathsPerMinute: 0, confidence: 0 };
    }

    // ── Zero-crossing peak detection on the derivative ──────────────────
    // Compute first derivative (difference between last two smoothed values)
    var n = this.smoothedSamples.length;
    var deriv = this.smoothedSamples[n - 1] - this.smoothedSamples[n - 2];

    // Sign: +1 for rising, -1 for falling, 0 for flat
    var derivSign = deriv > 0 ? 1 : (deriv < 0 ? -1 : 0);

    // A peak occurs when the derivative changes from positive to negative
    // (local maximum in Y-coordinate = chest/shoulder at highest point of
    // breathing cycle, since MediaPipe Y increases downward we actually
    // detect the local *minimum* in Y which corresponds to inhale peak).
    // We detect falling-to-rising transition (trough in Y = peak of inhale).
    if (this.prevDerivSign < 0 && derivSign >= 0) {
        // Record this peak
        this.peakTimestamps.push(now);

        // Trim old peaks
        if (this.peakTimestamps.length > PEAK_HISTORY_MAX) {
            this.peakTimestamps = this.peakTimestamps.slice(
                this.peakTimestamps.length - PEAK_HISTORY_MAX
            );
        }
    }

    if (derivSign !== 0) {
        this.prevDerivSign = derivSign;
    }

    // ── Calculate BPM from peak intervals ───────────────────────────────
    if (this.peakTimestamps.length >= 2) {
        var intervals = [];
        for (var i = 1; i < this.peakTimestamps.length; i++) {
            intervals.push(this.peakTimestamps[i] - this.peakTimestamps[i - 1]);
        }

        // Use only last 10 intervals for a responsive reading
        var recentIntervals = intervals.slice(Math.max(0, intervals.length - 10));

        var sum = 0;
        for (var j = 0; j < recentIntervals.length; j++) {
            sum += recentIntervals[j];
        }
        var avgIntervalMs = sum / recentIntervals.length;

        // Convert interval to BPM (1 breath per interval)
        if (avgIntervalMs > 0) {
            this.breathsPerMinute = Math.round((60000 / avgIntervalMs) * 10) / 10;
        }

        // Clamp to physiologically plausible range (4 - 60 BPM)
        if (this.breathsPerMinute < 4 || this.breathsPerMinute > 60) {
            this.breathsPerMinute = 0;
        }

        // ── Confidence calculation ──────────────────────────────────────
        // Based on: number of peaks, consistency of intervals, and sample count
        var peakConfidence = Math.min(1, recentIntervals.length / CONFIDENCE_MIN_PEAKS);

        // Interval consistency: coefficient of variation (lower = more consistent)
        var mean = avgIntervalMs;
        var variance = 0;
        for (var k = 0; k < recentIntervals.length; k++) {
            var diff = recentIntervals[k] - mean;
            variance += diff * diff;
        }
        variance /= recentIntervals.length;
        var stdDev = Math.sqrt(variance);
        var cv = mean > 0 ? stdDev / mean : 1;
        var consistencyConfidence = Math.max(0, 1 - cv);

        // Sample count confidence
        var sampleConfidence = Math.min(1, this.rawSamples.length / MIN_SAMPLES);

        this.confidence = Math.round(
            (peakConfidence * 0.4 + consistencyConfidence * 0.4 + sampleConfidence * 0.2) * 100
        ) / 100;

    } else {
        this.breathsPerMinute = 0;
        this.confidence = 0;
    }

    // ── Trim old raw/smoothed samples to prevent unbounded memory growth ─
    var maxHistory = 600; // ~10 seconds at 60 fps
    if (this.rawSamples.length > maxHistory) {
        var trim = this.rawSamples.length - maxHistory;
        this.rawSamples = this.rawSamples.slice(trim);
        this.smoothedSamples = this.smoothedSamples.slice(trim);
        this.timestamps = this.timestamps.slice(trim);
    }

    return {
        breathsPerMinute: this.breathsPerMinute,
        confidence: this.confidence
    };
};

/**
 * Reset the tracker for a new session.
 */
RespirationTracker.prototype.reset = function () {
    this.rawSamples = [];
    this.smoothedSamples = [];
    this.timestamps = [];
    this.peakTimestamps = [];
    this.prevDerivSign = 0;
    this.breathsPerMinute = 0;
    this.confidence = 0;
};

/**
 * Get current reading without updating.
 *
 * @returns {{ breathsPerMinute: number, confidence: number }}
 */
RespirationTracker.prototype.getStatus = function () {
    return {
        breathsPerMinute: this.breathsPerMinute,
        confidence: this.confidence
    };
};

// ────────────────────────────────────────────────────────────────────────────
// Internal helpers
// ────────────────────────────────────────────────────────────────────────────

/**
 * Simple moving average of the last `window` elements in `arr`.
 * Returns the smoothed value for the current (last) element.
 *
 * @param {number[]} arr
 * @param {number} window
 * @returns {number}
 */
RespirationTracker.prototype._sma = function (arr, window) {
    var start = Math.max(0, arr.length - window);
    var sum = 0;
    var count = 0;
    for (var i = start; i < arr.length; i++) {
        sum += arr[i];
        count++;
    }
    return sum / count;
};

// ── Module export ────────────────────────────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { RespirationTracker: RespirationTracker };
}
