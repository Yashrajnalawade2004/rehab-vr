/**
 * RehabVR — Text-to-Speech Feedback Module
 *
 * Uses the Web Speech API (window.speechSynthesis) to deliver real-time
 * audio feedback during exercise sessions.  Messages are queued and spoken
 * one at a time.  A cooldown prevents the same message from being repeated
 * within 5 seconds.
 *
 * Exported functions:
 *   speak(message)              — queue a message for speaking
 *   speakEncouragement()        — speak a random encouragement phrase
 *   speakCorrection(message)    — speak a corrective feedback message (priority)
 *   stopSpeaking()              — cancel all queued / active speech
 *   setEnabled(bool)            — enable or disable TTS globally
 */

// ────────────────────────────────────────────────────────────────────────────
// Configuration
// ────────────────────────────────────────────────────────────────────────────

var COOLDOWN_MS = 5000;  // do not repeat the same message within this window

var ENCOURAGEMENT_PHRASES = [
    'Great job!',
    'Keep it up!',
    "You're doing amazing!",
    'Almost there!',
    'Fantastic work!',
    'Stay strong!',
    "You've got this!",
    'Well done!'
];

// ────────────────────────────────────────────────────────────────────────────
// Internal state
// ────────────────────────────────────────────────────────────────────────────

/** Map of message text -> last-spoken timestamp (for cooldown) */
var _lastSpokenMap = {};

/** Whether TTS is globally enabled */
var _enabled = true;

/** Whether the synth is currently speaking */
var _isSpeaking = false;

/** FIFO queue of messages waiting to be spoken */
var _queue = [];

// ────────────────────────────────────────────────────────────────────────────
// Core speak function
// ────────────────────────────────────────────────────────────────────────────

/**
 * Queue a message for speech synthesis.  If the same message was spoken in
 * the last COOLDOWN_MS milliseconds it is silently dropped.
 *
 * @param {string} message
 */
function speak(message) {
    if (!_enabled) return;
    if (!message || typeof message !== 'string') return;
    if (!window.speechSynthesis) return;

    // Cooldown check
    var now = Date.now();
    if (_lastSpokenMap[message] && (now - _lastSpokenMap[message]) < COOLDOWN_MS) {
        return;
    }

    _queue.push(message);
    _processQueue();
}

/**
 * Speak a randomly chosen encouragement phrase.
 */
function speakEncouragement() {
    var idx = Math.floor(Math.random() * ENCOURAGEMENT_PHRASES.length);
    speak(ENCOURAGEMENT_PHRASES[idx]);
}

/**
 * Speak a corrective feedback message.  Correction messages are given
 * priority: they are pushed to the front of the queue (but still respect
 * cooldown).
 *
 * @param {string} message
 */
function speakCorrection(message) {
    if (!_enabled) return;
    if (!message || typeof message !== 'string') return;
    if (!window.speechSynthesis) return;

    var now = Date.now();
    if (_lastSpokenMap[message] && (now - _lastSpokenMap[message]) < COOLDOWN_MS) {
        return;
    }

    // Priority: insert at front
    _queue.unshift(message);
    _processQueue();
}

/**
 * Cancel all queued and currently-speaking utterances.
 */
function stopSpeaking() {
    _queue = [];
    _isSpeaking = false;
    if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
    }
}

/**
 * Enable or disable TTS globally.
 *
 * @param {boolean} enabled
 */
function setEnabled(enabled) {
    _enabled = !!enabled;
    if (!_enabled) {
        stopSpeaking();
    }
}

/**
 * Check whether TTS is currently enabled.
 *
 * @returns {boolean}
 */
function isEnabled() {
    return _enabled;
}

// ────────────────────────────────────────────────────────────────────────────
// Queue processor
// ────────────────────────────────────────────────────────────────────────────

function _processQueue() {
    if (_isSpeaking) return;
    if (_queue.length === 0) return;

    var message = _queue.shift();

    // Re-check cooldown (message may have sat in queue)
    var now = Date.now();
    if (_lastSpokenMap[message] && (now - _lastSpokenMap[message]) < COOLDOWN_MS) {
        // Skip this message, try next
        _processQueue();
        return;
    }

    _isSpeaking = true;
    _lastSpokenMap[message] = now;

    var utterance = new SpeechSynthesisUtterance(message);
    utterance.rate = 1.1;     // slightly faster than default
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    utterance.lang = 'en-US';

    utterance.onend = function () {
        _isSpeaking = false;
        _processQueue();
    };

    utterance.onerror = function () {
        _isSpeaking = false;
        _processQueue();
    };

    window.speechSynthesis.speak(utterance);
}

// ────────────────────────────────────────────────────────────────────────────
// Periodic cleanup of stale cooldown entries (prevent memory leak)
// ────────────────────────────────────────────────────────────────────────────

setInterval(function () {
    var now = Date.now();
    var keys = Object.keys(_lastSpokenMap);
    for (var i = 0; i < keys.length; i++) {
        if (now - _lastSpokenMap[keys[i]] > COOLDOWN_MS * 2) {
            delete _lastSpokenMap[keys[i]];
        }
    }
}, 30000);

// ── Module export ────────────────────────────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        speak: speak,
        speakEncouragement: speakEncouragement,
        speakCorrection: speakCorrection,
        stopSpeaking: stopSpeaking,
        setEnabled: setEnabled,
        isEnabled: isEnabled
    };
}
