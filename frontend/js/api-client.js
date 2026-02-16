/**
 * RehabVR — API Client Module
 *
 * Communicates with the FastAPI backend.  The auth token is stored in a
 * module-scoped variable (NOT in localStorage) for security.
 *
 * Exported object: ApiClient
 *   .login(email, password)
 *   .logout()
 *   .getMe()
 *   .getPatients()
 *   .createPatient(data)
 *   .getPatient(id)
 *   .updatePatient(id, data)
 *   .deletePatient(id)
 *   .createSession(data)
 *   .getSessions(patientId)
 *   .getSession(sessionId)
 *   .getSessionReport(sessionId)
 *   .getPatientStats(patientId)
 *   .analyzePose(exerciseType, keypoints)
 */

// ────────────────────────────────────────────────────────────────────────────
// Configuration
// ────────────────────────────────────────────────────────────────────────────

var BASE_URL = 'http://localhost:8000';

// ────────────────────────────────────────────────────────────────────────────
// Internal state — token stored in memory only
// ────────────────────────────────────────────────────────────────────────────

var _accessToken = null;
var _refreshToken = null;

// ────────────────────────────────────────────────────────────────────────────
// Fetch wrapper
// ────────────────────────────────────────────────────────────────────────────

/**
 * Generic fetch wrapper that attaches the Authorization header and handles
 * common error scenarios.
 *
 * @param {string} path      — API path (e.g. "/patients")
 * @param {Object} [options] — fetch options (method, body, headers, etc.)
 * @returns {Promise<any>}   — parsed JSON response
 */
function _request(path, options) {
    options = options || {};
    var headers = options.headers || {};
    headers['Content-Type'] = 'application/json';

    if (_accessToken) {
        headers['Authorization'] = 'Bearer ' + _accessToken;
    }

    options.headers = headers;

    if (options.body && typeof options.body === 'object') {
        options.body = JSON.stringify(options.body);
    }

    return fetch(BASE_URL + path, options)
        .then(function (response) {
            // Handle 401 — redirect to login
            if (response.status === 401) {
                _accessToken = null;
                _refreshToken = null;
                // Dispatch a custom event so the app layer can react
                window.dispatchEvent(new CustomEvent('rehab-auth-expired'));
                return Promise.reject(new Error('Authentication expired. Please log in again.'));
            }

            // Handle other non-OK responses
            if (!response.ok) {
                return response.json().then(function (errBody) {
                    var msg = errBody.detail || errBody.message || ('HTTP ' + response.status);
                    return Promise.reject(new Error(msg));
                }).catch(function () {
                    return Promise.reject(new Error('HTTP ' + response.status));
                });
            }

            // 204 No Content
            if (response.status === 204) {
                return null;
            }

            return response.json();
        });
}

// ────────────────────────────────────────────────────────────────────────────
// Auth endpoints
// ────────────────────────────────────────────────────────────────────────────

/**
 * Log in with email and password.  On success, stores the access token in
 * memory and returns the user data.
 *
 * @param {string} email
 * @param {string} password
 * @returns {Promise<Object>}
 */
function login(email, password) {
    return _request('/auth/login', {
        method: 'POST',
        body: { email: email, password: password }
    }).then(function (data) {
        _accessToken = data.access_token;
        _refreshToken = data.refresh_token || null;
        return data;
    });
}

/**
 * Log out and clear the stored token.
 *
 * @returns {Promise<void>}
 */
function logout() {
    return _request('/auth/logout', { method: 'POST' })
        .catch(function () {
            // Even if the server call fails, clear local token
        })
        .then(function () {
            _accessToken = null;
            _refreshToken = null;
        });
}

/**
 * Get the currently authenticated user's profile.
 *
 * @returns {Promise<Object>}
 */
function getMe() {
    return _request('/auth/me');
}

/**
 * Check if we currently hold an auth token.
 *
 * @returns {boolean}
 */
function isAuthenticated() {
    return _accessToken !== null;
}

/**
 * Manually set the access token (useful if token is obtained externally,
 * e.g. from Supabase Auth on the client side).
 *
 * @param {string} token
 */
function setToken(token) {
    _accessToken = token;
}

// ────────────────────────────────────────────────────────────────────────────
// Patients endpoints
// ────────────────────────────────────────────────────────────────────────────

/**
 * List all patients for the authenticated doctor.
 *
 * @returns {Promise<Array>}
 */
function getPatients() {
    return _request('/patients');
}

/**
 * Create a new patient.
 *
 * @param {Object} data — { name, age, gender, condition, medical_notes, contact_phone, contact_email }
 * @returns {Promise<Object>}
 */
function createPatient(data) {
    return _request('/patients', {
        method: 'POST',
        body: data
    });
}

/**
 * Get a single patient by ID.
 *
 * @param {string} id — patient UUID
 * @returns {Promise<Object>}
 */
function getPatient(id) {
    return _request('/patients/' + id);
}

/**
 * Update a patient.
 *
 * @param {string} id
 * @param {Object} data
 * @returns {Promise<Object>}
 */
function updatePatient(id, data) {
    return _request('/patients/' + id, {
        method: 'PUT',
        body: data
    });
}

/**
 * Delete a patient.
 *
 * @param {string} id
 * @returns {Promise<void>}
 */
function deletePatient(id) {
    return _request('/patients/' + id, {
        method: 'DELETE'
    });
}

// ────────────────────────────────────────────────────────────────────────────
// Sessions endpoints
// ────────────────────────────────────────────────────────────────────────────

/**
 * Create a new session record.
 *
 * @param {Object} data — SessionCreate schema fields
 * @returns {Promise<Object>}
 */
function createSession(data) {
    return _request('/sessions', {
        method: 'POST',
        body: data
    });
}

/**
 * List sessions for a given patient.
 *
 * @param {string} patientId
 * @returns {Promise<Array>}
 */
function getSessions(patientId) {
    return _request('/sessions?patient_id=' + encodeURIComponent(patientId));
}

/**
 * Get a single session by ID.
 *
 * @param {string} sessionId
 * @returns {Promise<Object>}
 */
function getSession(sessionId) {
    return _request('/sessions/' + sessionId);
}

/**
 * Generate / download a PDF report for a session.
 *
 * @param {string} sessionId
 * @returns {Promise<Object>} — { report_url: "..." }
 */
function getSessionReport(sessionId) {
    return _request('/sessions/' + sessionId + '/report');
}

/**
 * Get aggregated stats for a patient (avg accuracy, total reps, improvement trend).
 *
 * @param {string} patientId
 * @returns {Promise<Object>}
 */
function getPatientStats(patientId) {
    return _request('/sessions/stats/' + patientId);
}

// ────────────────────────────────────────────────────────────────────────────
// Pose analysis endpoint
// ────────────────────────────────────────────────────────────────────────────

/**
 * Send keypoints to the backend for server-side pose analysis.
 *
 * @param {string} exerciseType — "squats" | "suryanamaskar" | "knee_rehab" | "balance"
 * @param {Array}  keypoints    — array of 33 { x, y, z, visibility } objects
 * @returns {Promise<Object>}  — PoseAnalysisResponse
 */
function analyzePose(exerciseType, keypoints) {
    return _request('/pose/analyze', {
        method: 'POST',
        body: {
            exercise_type: exerciseType,
            keypoints: keypoints
        }
    });
}

// ────────────────────────────────────────────────────────────────────────────
// Configuration setter
// ────────────────────────────────────────────────────────────────────────────

/**
 * Override the default backend base URL.
 *
 * @param {string} url — e.g. "https://api.example.com"
 */
function setBaseUrl(url) {
    // Strip trailing slash
    BASE_URL = url.replace(/\/+$/, '');
}

// ────────────────────────────────────────────────────────────────────────────
// Public API object
// ────────────────────────────────────────────────────────────────────────────

var ApiClient = {
    login: login,
    logout: logout,
    getMe: getMe,
    isAuthenticated: isAuthenticated,
    setToken: setToken,
    setBaseUrl: setBaseUrl,
    getPatients: getPatients,
    createPatient: createPatient,
    getPatient: getPatient,
    updatePatient: updatePatient,
    deletePatient: deletePatient,
    createSession: createSession,
    getSessions: getSessions,
    getSession: getSession,
    getSessionReport: getSessionReport,
    getPatientStats: getPatientStats,
    analyzePose: analyzePose
};

// ── Module export ────────────────────────────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ApiClient: ApiClient };
}
