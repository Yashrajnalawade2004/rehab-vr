/**
 * RehabVR — Main Application Controller
 *
 * Wires together all modules (pose detector, exercise validator, rep counter,
 * fatigue detector, respiration tracker, TTS feedback, API client) and drives
 * the full user-facing workflow:
 *
 *   1. Exercise selection screen
 *   2. Pre-session (patient name, webcam preview, Start button)
 *   3. Live exercise session
 *   4. Session complete / summary
 *
 * All UI is managed by showing / hiding screen <div>s in index.html.
 */

/* global startPoseDetection, extractAngles, validateExercise, detectSuryanamaskarPose,
          RepCounter, FatigueDetector, RespirationTracker,
          speak, speakEncouragement, speakCorrection, stopSpeaking, setEnabled,
          ApiClient */

(function () {
    'use strict';

    // ────────────────────────────────────────────────────────────────────
    // Application state
    // ────────────────────────────────────────────────────────────────────

    var state = {
        currentScreen: 'select',
        exerciseType: null,
        patientName: '',
        patientId: null,

        // Module instances (created on session start)
        poseHandle: null,
        repCounter: null,
        fatigueDetector: null,
        respirationTracker: null,

        // Session tracking
        sessionStartTime: null,
        lastRepCount: 0,
        accuracyHistory: [],
        feedbackLog: [],
        keypointsLog: [],
        lastFeedback: [],
        lastAccuracy: 0,
        encouragementInterval: null,

        // Live metrics
        currentAngles: {},
        currentRepCount: 0,
        currentFatigueScore: 0,
        currentIsFatigued: false,
        currentBreathsPerMinute: 0,
        currentRespirationConfidence: 0,

        // Suryanamaskar pose index
        currentPoseIndex: 0,

        // Webcam preview stream reference
        previewStream: null
    };

    // ────────────────────────────────────────────────────────────────────
    // DOM references (populated in init)
    // ────────────────────────────────────────────────────────────────────

    var dom = {};

    // ────────────────────────────────────────────────────────────────────
    // Exercise metadata
    // ────────────────────────────────────────────────────────────────────

    var EXERCISE_LABELS = {
        squats: 'Squats',
        suryanamaskar: 'Surya Namaskar',
        knee_rehab: 'Knee Rehabilitation',
        balance: 'Balance Exercise'
    };

    var EXERCISE_ICONS = {
        squats: '\u{1F3CB}',
        suryanamaskar: '\u2600',
        knee_rehab: '\u{1F9BE}',
        balance: '\u269A'
    };

    // ────────────────────────────────────────────────────────────────────
    // Initialisation
    // ────────────────────────────────────────────────────────────────────

    function init() {
        // ── Screens ──
        dom.selectScreen     = document.getElementById('screen-select');
        dom.presessionScreen = document.getElementById('screen-presession');
        dom.sessionScreen    = document.getElementById('screen-session');
        dom.completeScreen   = document.getElementById('screen-complete');

        // ── Exercise cards ──
        dom.exerciseCards = document.querySelectorAll('.exercise-card');

        // ── Pre-session ──
        dom.presessionExerciseName = document.getElementById('presession-exercise-name');
        dom.presessionExerciseIcon = document.getElementById('presession-exercise-icon');
        dom.presessionExerciseText = document.getElementById('presession-exercise-text');
        dom.patientNameInput       = document.getElementById('patient-name');
        dom.patientIdInput         = document.getElementById('patient-id');
        dom.previewVideo           = document.getElementById('preview-video');
        dom.webcamStatus           = document.getElementById('webcam-status');
        dom.webcamStatusText       = dom.webcamStatus ? dom.webcamStatus.querySelector('.webcam-status-text') : null;
        dom.btnStartSession        = document.getElementById('btn-start-session');
        dom.btnBackSelect          = document.getElementById('btn-back-select');

        // ── Live session ──
        dom.sessionVideo        = document.getElementById('session-video');
        dom.poseCanvas          = document.getElementById('pose-canvas');
        dom.sessionExerciseBadge = document.getElementById('session-exercise-badge');
        dom.sessionTimer        = document.getElementById('session-timer');
        dom.statsExerciseName   = document.getElementById('stats-exercise-name');
        dom.statsPatientName    = document.getElementById('stats-patient-name');
        dom.statReps            = document.getElementById('stat-reps');
        dom.statRepState        = document.getElementById('stat-rep-state');
        dom.statAccuracy        = document.getElementById('stat-accuracy');
        dom.accuracyCircle      = document.getElementById('accuracy-circle');
        dom.fatigueBarFill      = document.getElementById('fatigue-bar-fill');
        dom.fatigueValue        = document.getElementById('fatigue-value');
        dom.statBreathing       = document.getElementById('stat-breathing');
        dom.feedbackArea        = document.getElementById('feedback-area');
        dom.btnStopSession      = document.getElementById('btn-stop-session');

        // ── Complete screen ──
        dom.summaryReps      = document.getElementById('summary-reps');
        dom.summaryAccuracy  = document.getElementById('summary-accuracy');
        dom.summaryDuration  = document.getElementById('summary-duration');
        dom.summaryFatigue   = document.getElementById('summary-fatigue');
        dom.summaryBreathing = document.getElementById('summary-breathing');
        dom.summaryExercise  = document.getElementById('summary-exercise');
        dom.summaryFeedback  = document.getElementById('summary-feedback');
        dom.btnSaveSession   = document.getElementById('btn-save-session');
        dom.btnTryAgain      = document.getElementById('btn-try-again');
        dom.btnNewExercise   = document.getElementById('btn-new-exercise');
        dom.saveStatus       = document.getElementById('save-status');

        // ── Event listeners ──────────────────────────────────────────

        // Exercise selection — click a card to choose exercise
        if (dom.exerciseCards) {
            dom.exerciseCards.forEach(function (card) {
                card.addEventListener('click', function () {
                    var type = card.getAttribute('data-exercise');
                    selectExercise(type);
                });
            });
        }

        // Pre-session: Back button
        if (dom.btnBackSelect) {
            dom.btnBackSelect.addEventListener('click', function () {
                stopWebcamPreview();
                showScreen('select');
            });
        }

        // Pre-session: Start session
        if (dom.btnStartSession) {
            dom.btnStartSession.addEventListener('click', startSession);
        }

        // Live session: Stop
        if (dom.btnStopSession) {
            dom.btnStopSession.addEventListener('click', stopSession);
        }

        // Complete screen buttons
        if (dom.btnSaveSession) {
            dom.btnSaveSession.addEventListener('click', saveSession);
        }
        if (dom.btnTryAgain) {
            dom.btnTryAgain.addEventListener('click', function () {
                showScreen('presession');
            });
        }
        if (dom.btnNewExercise) {
            dom.btnNewExercise.addEventListener('click', function () {
                showScreen('select');
            });
        }

        // ── Show initial screen ──
        showScreen('select');
    }

    // ────────────────────────────────────────────────────────────────────
    // Screen management
    // ────────────────────────────────────────────────────────────────────

    function showScreen(name) {
        var screens = {
            select:     dom.selectScreen,
            presession: dom.presessionScreen,
            session:    dom.sessionScreen,
            complete:   dom.completeScreen
        };

        // Hide all screens
        Object.keys(screens).forEach(function (key) {
            var el = screens[key];
            if (el) {
                el.classList.remove('active');
                el.style.display = 'none';
            }
        });

        state.currentScreen = name;

        // Show the target screen
        var target = screens[name];
        if (target) {
            target.style.display = '';
            target.classList.add('active');
        }

        // Screen-specific setup
        if (name === 'presession') {
            startWebcamPreview();
        }
    }

    // ────────────────────────────────────────────────────────────────────
    // Exercise selection
    // ────────────────────────────────────────────────────────────────────

    function selectExercise(type) {
        state.exerciseType = type;

        // Highlight the selected card
        if (dom.exerciseCards) {
            dom.exerciseCards.forEach(function (card) {
                card.classList.remove('selected');
                if (card.getAttribute('data-exercise') === type) {
                    card.classList.add('selected');
                }
            });
        }

        // Update pre-session labels
        var label = EXERCISE_LABELS[type] || type;
        var icon = EXERCISE_ICONS[type] || '';
        if (dom.presessionExerciseName) dom.presessionExerciseName.textContent = label;
        if (dom.presessionExerciseIcon) dom.presessionExerciseIcon.textContent = icon;
        if (dom.presessionExerciseText) dom.presessionExerciseText.textContent = label;

        showScreen('presession');
    }

    // ────────────────────────────────────────────────────────────────────
    // Webcam preview (pre-session)
    // ────────────────────────────────────────────────────────────────────

    function startWebcamPreview() {
        if (!dom.previewVideo) return;

        if (dom.webcamStatusText) dom.webcamStatusText.textContent = 'Initializing camera...';
        if (dom.webcamStatus) dom.webcamStatus.style.display = '';

        navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }
        })
        .then(function (stream) {
            state.previewStream = stream;
            dom.previewVideo.srcObject = stream;
            dom.previewVideo.play();
            // Hide the status overlay once camera is live
            if (dom.webcamStatus) dom.webcamStatus.style.display = 'none';
        })
        .catch(function (err) {
            console.error('Camera access denied:', err);
            if (dom.webcamStatusText) {
                dom.webcamStatusText.textContent = 'Camera access denied. Please allow camera permissions.';
            }
        });
    }

    function stopWebcamPreview() {
        if (state.previewStream) {
            state.previewStream.getTracks().forEach(function (t) { t.stop(); });
            state.previewStream = null;
        }
        if (dom.previewVideo) {
            dom.previewVideo.srcObject = null;
        }
    }

    // ────────────────────────────────────────────────────────────────────
    // Start session
    // ────────────────────────────────────────────────────────────────────

    function startSession() {
        // Gather patient info
        state.patientName = (dom.patientNameInput && dom.patientNameInput.value.trim())
            ? dom.patientNameInput.value.trim()
            : 'Anonymous';
        state.patientId = (dom.patientIdInput && dom.patientIdInput.value.trim())
            ? dom.patientIdInput.value.trim()
            : null;

        // Stop preview stream (pose detector will start its own)
        stopWebcamPreview();

        // Reset session data
        state.sessionStartTime = Date.now();
        state.lastRepCount = 0;
        state.accuracyHistory = [];
        state.feedbackLog = [];
        state.keypointsLog = [];
        state.lastFeedback = [];
        state.lastAccuracy = 0;
        state.currentPoseIndex = 0;
        state.currentRepCount = 0;
        state.currentFatigueScore = 0;
        state.currentIsFatigued = false;

        // Initialise modules
        state.repCounter = new RepCounter(state.exerciseType);
        state.fatigueDetector = new FatigueDetector();
        state.respirationTracker = new RespirationTracker();

        // Update live session UI labels
        var label = EXERCISE_LABELS[state.exerciseType] || state.exerciseType;
        if (dom.sessionExerciseBadge) dom.sessionExerciseBadge.textContent = label;
        if (dom.statsExerciseName) dom.statsExerciseName.textContent = label;
        if (dom.statsPatientName) dom.statsPatientName.textContent = state.patientName;
        if (dom.sessionTimer) dom.sessionTimer.textContent = '00:00';
        if (dom.statReps) dom.statReps.textContent = '0';
        if (dom.statAccuracy) dom.statAccuracy.textContent = '0%';
        if (dom.fatigueBarFill) dom.fatigueBarFill.style.width = '0%';
        if (dom.fatigueValue) dom.fatigueValue.textContent = '0%';
        if (dom.statBreathing) dom.statBreathing.textContent = '--';
        if (dom.feedbackArea) dom.feedbackArea.innerHTML = '<div class="feedback-msg feedback-info">Waiting for pose detection...</div>';

        // Show live screen
        showScreen('session');

        // Start pose detection
        if (dom.sessionVideo && dom.poseCanvas) {
            state.poseHandle = startPoseDetection(dom.sessionVideo, dom.poseCanvas, onPoseResults);
        }

        // Start timer
        state._timerInterval = setInterval(updateTimer, 1000);

        // Periodic encouragement every 30 seconds
        state.encouragementInterval = setInterval(function () {
            if (state.currentScreen === 'session') {
                speakEncouragement();
            }
        }, 30000);

        speak('Session started. Begin your ' + label + '.');
    }

    // ────────────────────────────────────────────────────────────────────
    // Per-frame pose results callback
    // ────────────────────────────────────────────────────────────────────

    function onPoseResults(landmarks) {
        if (state.currentScreen !== 'session') return;

        // 1. Extract angles
        var angles = extractAngles(landmarks);
        state.currentAngles = angles;

        // For suryanamaskar, detect the current pose
        if (state.exerciseType === 'suryanamaskar' && typeof detectSuryanamaskarPose === 'function') {
            angles._detectedPoseIndex = detectSuryanamaskarPose(angles);
        }

        // 2. Validate exercise → get feedback
        var validation = validateExercise(state.exerciseType, landmarks, state.currentPoseIndex);
        state.lastAccuracy = validation.accuracy;
        state.accuracyHistory.push(validation.accuracy);

        // 3. Update rep counter
        var repResult = state.repCounter.update(angles);
        state.currentRepCount = repResult.repCount;

        // Check if a new rep was just completed
        if (repResult.repCount > state.lastRepCount) {
            state.lastRepCount = repResult.repCount;

            // Update fatigue detector with rep timestamp
            var fatigueResult = state.fatigueDetector.update(Date.now());
            state.currentFatigueScore = fatigueResult.fatigueScore;
            state.currentIsFatigued = fatigueResult.isFatigued;

            speak('Rep ' + repResult.repCount);

            if (fatigueResult.isFatigued) {
                speakCorrection('You seem fatigued. Take a break if needed.');
            }
        }

        // For suryanamaskar, track pose index
        if (state.exerciseType === 'suryanamaskar' && typeof repResult.currentPoseIndex === 'number') {
            state.currentPoseIndex = repResult.currentPoseIndex;
        }

        // 4. Update respiration tracker
        var respResult = state.respirationTracker.update(landmarks);
        state.currentBreathsPerMinute = respResult.breathsPerMinute;
        state.currentRespirationConfidence = respResult.confidence;

        // 5. Speak corrective feedback (only if it changed)
        var newFeedback = validation.feedback || [];
        if (!arraysEqual(newFeedback, state.lastFeedback)) {
            state.lastFeedback = newFeedback;
            for (var i = 0; i < newFeedback.length; i++) {
                var msg = newFeedback[i];
                if (msg !== 'Great form! Keep going' &&
                    msg !== 'Good range of motion!' &&
                    msg !== 'Excellent balance!' &&
                    msg.indexOf('Hold this pose') === -1) {
                    speakCorrection(msg);
                }
            }
            state.feedbackLog.push({
                time: Date.now() - state.sessionStartTime,
                feedback: newFeedback.slice()
            });
        }

        // 6. Periodically log keypoints (~once per second)
        if (state.keypointsLog.length === 0 ||
            (Date.now() - state.sessionStartTime) - (state.keypointsLog.length * 1000) >= 1000) {
            state.keypointsLog.push({
                time: Date.now() - state.sessionStartTime,
                angles: {
                    kneeAngle: Math.round((angles.kneeAngle || 0) * 10) / 10,
                    backTilt: Math.round((angles.backTilt || 0) * 10) / 10,
                    hipAsymmetry: Math.round((angles.hipAsymmetry || 0) * 10) / 10
                }
            });
        }

        // 7. Update the UI
        updateLiveUI(validation, repResult);
    }

    // ────────────────────────────────────────────────────────────────────
    // Live UI updates
    // ────────────────────────────────────────────────────────────────────

    function updateLiveUI(validation, repResult) {
        // Rep count
        if (dom.statReps) {
            dom.statReps.textContent = state.currentRepCount;
        }
        if (dom.statRepState) {
            dom.statRepState.textContent = repResult.currentState || 'Ready';
        }

        // Accuracy (text + ring)
        var acc = Math.round(state.lastAccuracy);
        if (dom.statAccuracy) {
            dom.statAccuracy.textContent = acc + '%';
        }
        if (dom.accuracyCircle) {
            // SVG circle: circumference = 2 * PI * 52 ≈ 326.73
            var circumference = 2 * Math.PI * 52;
            var offset = circumference - (acc / 100) * circumference;
            dom.accuracyCircle.style.strokeDasharray = circumference;
            dom.accuracyCircle.style.strokeDashoffset = offset;
            // Color based on accuracy
            if (acc >= 80) {
                dom.accuracyCircle.style.stroke = '#00d4ff';
            } else if (acc >= 50) {
                dom.accuracyCircle.style.stroke = '#ffcc00';
            } else {
                dom.accuracyCircle.style.stroke = '#ff4060';
            }
        }

        // Fatigue
        var fatigue = Math.round(state.currentFatigueScore);
        if (dom.fatigueBarFill) {
            dom.fatigueBarFill.style.width = Math.min(100, fatigue) + '%';
            if (fatigue > 60) {
                dom.fatigueBarFill.style.background = 'linear-gradient(90deg, #ff4060, #ff6080)';
            } else if (fatigue > 30) {
                dom.fatigueBarFill.style.background = 'linear-gradient(90deg, #ffcc00, #ffdd44)';
            } else {
                dom.fatigueBarFill.style.background = 'linear-gradient(90deg, #00d4ff, #00e8ff)';
            }
        }
        if (dom.fatigueValue) {
            dom.fatigueValue.textContent = fatigue + '%';
        }

        // Breathing rate
        if (dom.statBreathing) {
            if (state.currentRespirationConfidence > 0.3) {
                dom.statBreathing.textContent = Math.round(state.currentBreathsPerMinute);
            } else {
                dom.statBreathing.textContent = '--';
            }
        }

        // Live feedback
        if (dom.feedbackArea) {
            var feedback = validation.feedback || [];
            if (feedback.length > 0) {
                var html = '';
                for (var i = 0; i < feedback.length; i++) {
                    var isPositive = (
                        feedback[i] === 'Great form! Keep going' ||
                        feedback[i] === 'Good range of motion!' ||
                        feedback[i] === 'Excellent balance!' ||
                        feedback[i].indexOf('Hold this pose') !== -1
                    );
                    html += '<div class="feedback-msg ' + (isPositive ? 'feedback-positive' : 'feedback-correction') + '">' +
                            feedback[i] + '</div>';
                }
                dom.feedbackArea.innerHTML = html;
            }
        }
    }

    function updateTimer() {
        if (!state.sessionStartTime || !dom.sessionTimer) return;
        var elapsed = Math.floor((Date.now() - state.sessionStartTime) / 1000);
        var mins = Math.floor(elapsed / 60);
        var secs = elapsed % 60;
        dom.sessionTimer.textContent =
            (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
    }

    // ────────────────────────────────────────────────────────────────────
    // Stop session
    // ────────────────────────────────────────────────────────────────────

    function stopSession() {
        // Stop pose detection
        if (state.poseHandle) {
            state.poseHandle.stop();
            state.poseHandle = null;
        }

        // Stop timers
        if (state._timerInterval) {
            clearInterval(state._timerInterval);
            state._timerInterval = null;
        }
        if (state.encouragementInterval) {
            clearInterval(state.encouragementInterval);
            state.encouragementInterval = null;
        }

        // Stop TTS
        if (typeof stopSpeaking === 'function') stopSpeaking();
        speak('Session complete. Well done!');

        // Compile summary
        var duration = Math.round((Date.now() - state.sessionStartTime) / 1000);
        var avgAccuracy = 0;
        if (state.accuracyHistory.length > 0) {
            var sum = 0;
            for (var i = 0; i < state.accuracyHistory.length; i++) {
                sum += state.accuracyHistory[i];
            }
            avgAccuracy = Math.round(sum / state.accuracyHistory.length);
        }

        var fatigueScore = state.currentFatigueScore;
        var breathRate = state.currentBreathsPerMinute;

        // Populate summary screen
        if (dom.summaryReps) dom.summaryReps.textContent = state.currentRepCount;
        if (dom.summaryAccuracy) dom.summaryAccuracy.textContent = avgAccuracy + '%';
        if (dom.summaryDuration) {
            var m = Math.floor(duration / 60);
            var s = duration % 60;
            dom.summaryDuration.textContent =
                (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
        }
        if (dom.summaryFatigue) dom.summaryFatigue.textContent = Math.round(fatigueScore) + '%';
        if (dom.summaryBreathing) {
            dom.summaryBreathing.textContent = breathRate > 0
                ? Math.round(breathRate) + ' bpm'
                : '--';
        }
        if (dom.summaryExercise) {
            dom.summaryExercise.textContent = EXERCISE_LABELS[state.exerciseType] || state.exerciseType;
        }

        // Feedback summary
        if (dom.summaryFeedback) {
            dom.summaryFeedback.innerHTML = '';
            var seen = {};
            var displayed = 0;
            for (var j = state.feedbackLog.length - 1; j >= 0 && displayed < 10; j--) {
                var entries = state.feedbackLog[j].feedback;
                for (var k = 0; k < entries.length; k++) {
                    if (!seen[entries[k]]) {
                        seen[entries[k]] = true;
                        var li = document.createElement('li');
                        li.textContent = entries[k];
                        dom.summaryFeedback.appendChild(li);
                        displayed++;
                    }
                }
            }
            if (displayed === 0) {
                dom.summaryFeedback.innerHTML = '<p class="feedback-summary-empty">No feedback recorded.</p>';
            }
        }

        // Store session data for saving
        state._sessionData = {
            patient_id: state.patientId,
            exercise_type: state.exerciseType,
            accuracy_score: avgAccuracy,
            repetition_count: state.currentRepCount,
            fatigue_score: Math.round(fatigueScore),
            respiratory_rate: Math.round(breathRate),
            improvement_index: 0,
            duration_seconds: duration,
            keypoints_log: state.keypointsLog,
            feedback_log: state.feedbackLog
        };

        if (dom.saveStatus) {
            dom.saveStatus.textContent = '';
            dom.saveStatus.classList.add('hidden');
        }

        showScreen('complete');
    }

    // ────────────────────────────────────────────────────────────────────
    // Save session to backend
    // ────────────────────────────────────────────────────────────────────

    function saveSession() {
        if (!state._sessionData) return;

        if (!state._sessionData.patient_id) {
            if (dom.saveStatus) {
                dom.saveStatus.textContent = 'No patient ID provided. Please enter a Patient ID on the setup screen to save sessions.';
                dom.saveStatus.className = 'save-status save-warning';
            }
            return;
        }

        if (dom.btnSaveSession) dom.btnSaveSession.disabled = true;
        if (dom.saveStatus) {
            dom.saveStatus.textContent = 'Saving...';
            dom.saveStatus.className = 'save-status';
        }

        ApiClient.createSession(state._sessionData)
            .then(function () {
                if (dom.btnSaveSession) dom.btnSaveSession.disabled = false;
                if (dom.saveStatus) {
                    dom.saveStatus.textContent = 'Session saved successfully!';
                    dom.saveStatus.className = 'save-status save-success';
                }
            })
            .catch(function (err) {
                if (dom.btnSaveSession) dom.btnSaveSession.disabled = false;
                if (dom.saveStatus) {
                    dom.saveStatus.textContent = 'Save failed: ' + (err.message || 'Unknown error');
                    dom.saveStatus.className = 'save-status save-error';
                }
            });
    }

    // ────────────────────────────────────────────────────────────────────
    // Utility
    // ────────────────────────────────────────────────────────────────────

    function arraysEqual(a, b) {
        if (a.length !== b.length) return false;
        for (var i = 0; i < a.length; i++) {
            if (a[i] !== b[i]) return false;
        }
        return true;
    }

    // ────────────────────────────────────────────────────────────────────
    // Bootstrap
    // ────────────────────────────────────────────────────────────────────

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
