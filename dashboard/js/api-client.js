/* ============================================================
   RehabVR Dashboard - API Client
   ============================================================ */

const DashboardAPI = (function () {
    'use strict';

    const BASE_URL = 'http://localhost:8000';

    /**
     * Internal helper: build headers with JSON content type and bearer token.
     */
    function _headers() {
        const h = { 'Content-Type': 'application/json' };
        const token = Auth.getToken();
        if (token) {
            h['Authorization'] = `Bearer ${token}`;
        }
        return h;
    }

    /**
     * Internal helper: perform a fetch, handle 401, parse JSON.
     * For non-JSON responses (like PDF), use _fetchRaw.
     */
    async function _fetch(path, options = {}) {
        const url = `${BASE_URL}${path}`;
        const config = {
            headers: _headers(),
            ...options,
        };

        const response = await fetch(url, config);

        if (response.status === 401) {
            Auth.handleUnauthorized();
            throw new Error('Session expired. Please log in again.');
        }

        if (!response.ok) {
            let message = `Request failed (${response.status})`;
            try {
                const errBody = await response.json();
                if (errBody.detail) {
                    message = typeof errBody.detail === 'string'
                        ? errBody.detail
                        : JSON.stringify(errBody.detail);
                }
            } catch (_) {
                // Not JSON
            }
            throw new Error(message);
        }

        // Some endpoints may return 204 No Content
        if (response.status === 204) return null;

        return response.json();
    }

    /**
     * Internal helper: fetch that returns the raw Response (for binary downloads).
     */
    async function _fetchRaw(path) {
        const url = `${BASE_URL}${path}`;
        const response = await fetch(url, {
            headers: _headers(),
        });

        if (response.status === 401) {
            Auth.handleUnauthorized();
            throw new Error('Session expired. Please log in again.');
        }

        if (!response.ok) {
            let message = `Download failed (${response.status})`;
            try {
                const errBody = await response.json();
                if (errBody.detail) {
                    message = typeof errBody.detail === 'string'
                        ? errBody.detail
                        : JSON.stringify(errBody.detail);
                }
            } catch (_) {
                // Not JSON
            }
            throw new Error(message);
        }

        return response;
    }

    // ==================== Patient Endpoints ====================

    /**
     * GET /patients - List all patients for the logged-in doctor.
     */
    async function getPatients() {
        return _fetch('/patients');
    }

    /**
     * GET /patients/{id} - Get a single patient by ID.
     */
    async function getPatient(id) {
        return _fetch(`/patients/${encodeURIComponent(id)}`);
    }

    /**
     * POST /patients - Create a new patient.
     */
    async function createPatient(data) {
        return _fetch('/patients', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    /**
     * PUT /patients/{id} - Update a patient.
     */
    async function updatePatient(id, data) {
        return _fetch(`/patients/${encodeURIComponent(id)}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }

    /**
     * DELETE /patients/{id} - Delete a patient.
     */
    async function deletePatient(id) {
        return _fetch(`/patients/${encodeURIComponent(id)}`, {
            method: 'DELETE',
        });
    }

    // ==================== Session Endpoints ====================

    /**
     * GET /sessions?patient_id={id} - List sessions for a patient.
     */
    async function getSessions(patientId) {
        return _fetch(`/sessions?patient_id=${encodeURIComponent(patientId)}`);
    }

    /**
     * GET /sessions/{id} - Get a single session by ID.
     */
    async function getSession(id) {
        return _fetch(`/sessions/${encodeURIComponent(id)}`);
    }

    /**
     * GET /sessions/stats/{patientId} - Get aggregated statistics for a patient.
     */
    async function getPatientStats(patientId) {
        return _fetch(`/sessions/stats/${encodeURIComponent(patientId)}`);
    }

    /**
     * GET /sessions/{sessionId}/report - Download a PDF session report.
     * Triggers a browser file download.
     */
    async function downloadReport(sessionId) {
        const response = await _fetchRaw(`/sessions/${encodeURIComponent(sessionId)}/report`);

        // The response may be a JSON with a URL, or a direct PDF blob.
        const contentType = response.headers.get('Content-Type') || '';

        if (contentType.includes('application/json')) {
            // Backend returned a URL to the report
            const data = await response.json();
            const reportUrl = data.report_url || data.url;
            if (reportUrl) {
                window.open(reportUrl, '_blank');
            } else {
                throw new Error('No report URL returned from server.');
            }
        } else {
            // Backend returned the PDF directly
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `session_report_${sessionId}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
    }

    // Public API
    return {
        getPatients,
        getPatient,
        createPatient,
        updatePatient,
        deletePatient,
        getSessions,
        getSession,
        getPatientStats,
        downloadReport,
    };
})();
