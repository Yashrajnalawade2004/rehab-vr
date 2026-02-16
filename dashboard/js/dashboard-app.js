/* ============================================================
   RehabVR Dashboard - Main Application Controller
   Hash-based router, page loading, and event wiring.
   ============================================================ */

const DashboardApp = (function () {
    'use strict';

    // Cache for fetched HTML fragments so we only load each once
    const _templateCache = {};

    // Current patient ID context (used by session detail to link back)
    let _currentPatientId = null;

    // All patients cache for search filtering
    let _allPatients = [];

    // ==================== Utility Helpers ====================

    /**
     * Fetch an HTML fragment from the pages/ directory.
     * Results are cached in memory for the session lifetime.
     */
    async function _fetchTemplate(path) {
        if (_templateCache[path]) {
            return _templateCache[path];
        }
        const response = await fetch(path);
        if (!response.ok) {
            throw new Error(`Failed to load template: ${path}`);
        }
        const html = await response.text();
        _templateCache[path] = html;
        return html;
    }

    /**
     * Insert HTML into the #content area.
     */
    function _setContent(html) {
        const content = document.getElementById('content');
        if (content) {
            content.innerHTML = html;
        }
    }

    /**
     * Show a loading spinner in the content area.
     */
    function _showLoader() {
        _setContent('<div class="spinner-overlay"><div class="spinner"></div></div>');
    }

    /**
     * Display a toast notification.
     */
    function _toast(message, type) {
        type = type || 'info';
        const container = document.getElementById('toast-container');
        if (!container) return;

        const iconMap = {
            success: '&#10004;',
            error: '&#10006;',
            info: '&#8505;',
        };

        const toast = document.createElement('div');
        toast.className = 'toast toast-' + type;
        toast.innerHTML =
            '<span class="toast-icon">' + (iconMap[type] || iconMap.info) + '</span>' +
            '<span class="toast-message">' + _escapeHtml(message) + '</span>';

        container.appendChild(toast);

        setTimeout(function () {
            toast.classList.add('toast-out');
            setTimeout(function () {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }, 3500);
    }

    /**
     * Escape HTML to prevent XSS in dynamic content.
     */
    function _escapeHtml(str) {
        if (str == null) return '';
        var s = String(str);
        return s
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    /**
     * Format a date string for display.
     */
    function _formatDate(dateStr) {
        if (!dateStr) return 'N/A';
        var d = new Date(dateStr);
        if (isNaN(d.getTime())) return String(dateStr);
        return d.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    }

    /**
     * Format a date string for display with time.
     */
    function _formatDateTime(dateStr) {
        if (!dateStr) return 'N/A';
        var d = new Date(dateStr);
        if (isNaN(d.getTime())) return String(dateStr);
        return d.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    /**
     * Format exercise type for display.
     */
    function _formatExercise(type) {
        var map = {
            squats: 'Squats',
            suryanamaskar: 'Surya Namaskar',
            knee_rehab: 'Knee Rehab',
            balance: 'Balance',
        };
        return map[type] || type || 'N/A';
    }

    /**
     * Format duration in seconds to human-readable string.
     */
    function _formatDuration(seconds) {
        if (seconds == null) return 'N/A';
        var s = Number(seconds);
        if (isNaN(s)) return String(seconds);
        if (s < 60) return s + 's';
        var m = Math.floor(s / 60);
        var rem = Math.round(s % 60);
        return m + 'm ' + rem + 's';
    }

    /**
     * Get patient initials for avatar.
     */
    function _getInitials(name) {
        if (!name) return '?';
        var parts = name.trim().split(/\s+/);
        if (parts.length >= 2) {
            return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
        }
        return parts[0].substring(0, 2).toUpperCase();
    }

    /**
     * Return a CSS class for accuracy level.
     */
    function _accuracyClass(score) {
        var n = Number(score);
        if (n >= 80) return 'high';
        if (n >= 50) return 'medium';
        return 'low';
    }

    /**
     * Return a badge class for accuracy level.
     */
    function _accuracyBadge(score) {
        var n = Number(score);
        if (n >= 80) return 'badge-success';
        if (n >= 50) return 'badge-warning';
        return 'badge-danger';
    }

    /**
     * Update sidebar active state based on current hash.
     */
    function _updateSidebarActive() {
        var hash = window.location.hash;
        var navItems = document.querySelectorAll('.sidebar-nav .nav-item');
        navItems.forEach(function (item) {
            item.classList.remove('active');
        });

        if (hash.startsWith('#/patients') || hash.startsWith('#/patient/') || hash.startsWith('#/session/')) {
            var patientsNav = document.getElementById('nav-patients');
            if (patientsNav) patientsNav.classList.add('active');
        }
    }

    /**
     * Toggle sidebar and shell visibility based on auth state.
     */
    function _updateShellVisibility(isLoggedIn) {
        var sidebar = document.getElementById('sidebar');
        var mobileToggle = document.getElementById('mobile-menu-toggle');

        if (sidebar) {
            sidebar.style.display = isLoggedIn ? '' : 'none';
        }
        if (mobileToggle) {
            mobileToggle.style.display = isLoggedIn ? '' : 'none';
        }

        var mainContent = document.querySelector('.main-content');
        if (mainContent) {
            mainContent.style.marginLeft = isLoggedIn ? '' : '0';
        }
    }

    // ==================== Router ====================

    /**
     * Main router: called on hash change and initial load.
     */
    function _route() {
        var hash = window.location.hash || '';

        // Destroy any existing charts before page transition
        DashboardCharts.destroyAll();

        // If no hash, set default
        if (!hash || hash === '#' || hash === '#/') {
            if (Auth.isAuthenticated()) {
                window.location.hash = '#/patients';
            } else {
                window.location.hash = '#/login';
            }
            return;
        }

        // Login and signup pages do not require auth
        if (hash === '#/login') {
            _updateShellVisibility(false);
            _loadLoginPage();
            return;
        }

        if (hash === '#/signup') {
            _updateShellVisibility(false);
            _loadSignupPage();
            return;
        }

        // All other pages require auth
        if (!Auth.isAuthenticated()) {
            window.location.hash = '#/login';
            return;
        }

        _updateShellVisibility(true);
        _updateSidebarActive();

        // Match routes
        if (hash === '#/patients') {
            _loadPatientsPage();
            return;
        }

        var patientMatch = hash.match(/^#\/patient\/(.+)$/);
        if (patientMatch) {
            _loadPatientDetailPage(patientMatch[1]);
            return;
        }

        var sessionMatch = hash.match(/^#\/session\/(.+)$/);
        if (sessionMatch) {
            _loadSessionDetailPage(sessionMatch[1]);
            return;
        }

        // Unknown route: redirect to patients
        if (Auth.isAuthenticated()) {
            window.location.hash = '#/patients';
        } else {
            window.location.hash = '#/login';
        }
    }

    // ==================== Login Page ====================

    async function _loadLoginPage() {
        try {
            var html = await _fetchTemplate('pages/login.html');
            _setContent(html);
            Auth.initLoginForm();
        } catch (err) {
            _setContent('<div class="empty-state"><h3>Failed to load login page</h3><p>' + _escapeHtml(err.message) + '</p></div>');
        }
    }

    // ==================== Signup Page ====================

    async function _loadSignupPage() {
        try {
            var html = await _fetchTemplate('pages/signup.html');
            _setContent(html);
            Auth.initSignupForm();
        } catch (err) {
            _setContent('<div class="empty-state"><h3>Failed to load signup page</h3><p>' + _escapeHtml(err.message) + '</p></div>');
        }
    }

    // ==================== Patients Page ====================

    async function _loadPatientsPage() {
        _showLoader();

        try {
            var templatePromise = _fetchTemplate('pages/patients.html');
            var dataPromise = DashboardAPI.getPatients();

            var results = await Promise.all([templatePromise, dataPromise]);
            var html = results[0];
            var patients = results[1];

            _setContent(html);

            // Normalize patients array
            _allPatients = Array.isArray(patients) ? patients : (patients && patients.patients ? patients.patients : []);

            _renderPatientsTable(_allPatients);
            _updatePatientCount(_allPatients.length);
            _wirePatientsPageEvents();
        } catch (err) {
            _setContent(
                '<div class="empty-state">' +
                '<div class="empty-icon">&#9888;</div>' +
                '<h3>Failed to load patients</h3>' +
                '<p>' + _escapeHtml(err.message) + '</p>' +
                '</div>'
            );
        }
    }

    function _renderPatientsTable(patients) {
        var tbody = document.getElementById('patients-tbody');
        if (!tbody) return;

        if (!patients || patients.length === 0) {
            tbody.innerHTML =
                '<tr><td colspan="6">' +
                '<div class="empty-state">' +
                '<div class="empty-icon">&#128101;</div>' +
                '<h3>No patients found</h3>' +
                '<p>Add your first patient to get started.</p>' +
                '</div>' +
                '</td></tr>';
            return;
        }

        var rows = patients.map(function (p) {
            var lastSession = p.last_session_date ? _formatDate(p.last_session_date) : 'No sessions';
            var sessionCount = p.session_count != null ? p.session_count : '--';
            var avgAccuracy = p.avg_accuracy != null ? Number(p.avg_accuracy).toFixed(1) + '%' : '--';
            var accClass = p.avg_accuracy != null ? _accuracyBadge(p.avg_accuracy) : 'badge-info';

            return (
                '<tr data-patient-id="' + _escapeHtml(p.id) + '" class="patient-row">' +
                '<td class="cell-accent">' + _escapeHtml(p.name) + '</td>' +
                '<td>' + _escapeHtml(p.age) + '</td>' +
                '<td><span class="badge badge-accent">' + _escapeHtml(p.condition) + '</span></td>' +
                '<td class="cell-muted">' + lastSession + '</td>' +
                '<td>' + _escapeHtml(sessionCount) + '</td>' +
                '<td><span class="badge ' + accClass + '">' + avgAccuracy + '</span></td>' +
                '</tr>'
            );
        });

        tbody.innerHTML = rows.join('');

        // Click handler for table rows to navigate to patient detail
        var rowEls = tbody.querySelectorAll('.patient-row');
        rowEls.forEach(function (row) {
            row.addEventListener('click', function () {
                var pid = this.getAttribute('data-patient-id');
                if (pid) {
                    window.location.hash = '#/patient/' + pid;
                }
            });
        });
    }

    function _updatePatientCount(count) {
        var el = document.getElementById('patient-count');
        if (el) {
            el.textContent = count + ' patient' + (count !== 1 ? 's' : '');
        }
    }

    function _wirePatientsPageEvents() {
        // Search filtering
        var searchInput = document.getElementById('patient-search');
        if (searchInput) {
            searchInput.addEventListener('input', function () {
                var query = this.value.toLowerCase().trim();
                if (!query) {
                    _renderPatientsTable(_allPatients);
                    _updatePatientCount(_allPatients.length);
                    return;
                }
                var filtered = _allPatients.filter(function (p) {
                    return (
                        (p.name && p.name.toLowerCase().indexOf(query) !== -1) ||
                        (p.condition && p.condition.toLowerCase().indexOf(query) !== -1) ||
                        (p.contact_email && p.contact_email.toLowerCase().indexOf(query) !== -1)
                    );
                });
                _renderPatientsTable(filtered);
                _updatePatientCount(filtered.length);
            });
        }

        // Add Patient modal
        var addBtn = document.getElementById('add-patient-btn');
        var modal = document.getElementById('add-patient-modal');
        var closeBtn = document.getElementById('modal-close-btn');
        var cancelBtn = document.getElementById('modal-cancel-btn');
        var saveBtn = document.getElementById('modal-save-btn');
        var form = document.getElementById('add-patient-form');

        function openModal() {
            if (modal) modal.classList.add('visible');
        }

        function closeModal() {
            if (modal) modal.classList.remove('visible');
            if (form) form.reset();
        }

        if (addBtn) addBtn.addEventListener('click', openModal);
        if (closeBtn) closeBtn.addEventListener('click', closeModal);
        if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

        // Close modal on overlay click
        if (modal) {
            modal.addEventListener('click', function (e) {
                if (e.target === modal) closeModal();
            });
        }

        // Save patient
        if (saveBtn) {
            saveBtn.addEventListener('click', async function () {
                if (!form) return;

                // Validate required fields
                var name = document.getElementById('patient-name').value.trim();
                var age = document.getElementById('patient-age').value.trim();
                var gender = document.getElementById('patient-gender').value;
                var condition = document.getElementById('patient-condition').value.trim();

                if (!name || !age || !gender || !condition) {
                    _toast('Please fill in all required fields.', 'error');
                    return;
                }

                var data = {
                    name: name,
                    age: parseInt(age, 10),
                    gender: gender,
                    condition: condition,
                    medical_notes: document.getElementById('patient-notes').value.trim(),
                    contact_phone: document.getElementById('patient-phone').value.trim(),
                    contact_email: document.getElementById('patient-email').value.trim(),
                };

                saveBtn.disabled = true;
                saveBtn.textContent = 'Saving...';

                try {
                    await DashboardAPI.createPatient(data);
                    _toast('Patient added successfully.', 'success');
                    closeModal();
                    // Reload patients list
                    _loadPatientsPage();
                } catch (err) {
                    _toast('Failed to add patient: ' + err.message, 'error');
                } finally {
                    saveBtn.disabled = false;
                    saveBtn.textContent = 'Save Patient';
                }
            });
        }
    }

    // ==================== Patient Detail Page ====================

    async function _loadPatientDetailPage(patientId) {
        _showLoader();
        _currentPatientId = patientId;

        try {
            var templatePromise = _fetchTemplate('pages/patient-detail.html');
            var patientPromise = DashboardAPI.getPatient(patientId);
            var sessionsPromise = DashboardAPI.getSessions(patientId);
            var statsPromise = DashboardAPI.getPatientStats(patientId).catch(function () { return null; });

            var results = await Promise.all([templatePromise, patientPromise, sessionsPromise, statsPromise]);
            var html = results[0];
            var patient = results[1];
            var sessionsData = results[2];
            var stats = results[3];

            _setContent(html);

            // Normalize sessions array
            var sessions = Array.isArray(sessionsData) ? sessionsData : (sessionsData && sessionsData.sessions ? sessionsData.sessions : []);

            _populatePatientDetail(patient, sessions, stats);
            _wirePatientDetailEvents(patient, sessions);
        } catch (err) {
            _setContent(
                '<div class="empty-state">' +
                '<div class="empty-icon">&#9888;</div>' +
                '<h3>Failed to load patient details</h3>' +
                '<p>' + _escapeHtml(err.message) + '</p>' +
                '<a class="back-link" href="#/patients">&#8592; Back to Patients</a>' +
                '</div>'
            );
        }
    }

    function _populatePatientDetail(patient, sessions, stats) {
        // Avatar
        var avatarEl = document.getElementById('patient-avatar');
        if (avatarEl) avatarEl.textContent = _getInitials(patient.name);

        // Basic info
        _setTextById('patient-name', patient.name);
        _setTextById('patient-age', patient.age);
        _setTextById('patient-gender', _capitalizeFirst(patient.gender));
        _setTextById('patient-condition', patient.condition);
        _setTextById('patient-phone', patient.contact_phone || 'N/A');
        _setTextById('patient-email', patient.contact_email || 'N/A');

        var notesEl = document.getElementById('patient-notes');
        if (notesEl) {
            if (patient.medical_notes) {
                notesEl.textContent = patient.medical_notes;
                notesEl.style.display = '';
            } else {
                notesEl.style.display = 'none';
            }
        }

        // Stats
        if (stats) {
            _setTextById('stat-total-sessions', stats.total_sessions != null ? stats.total_sessions : sessions.length);
            _setTextById('stat-avg-accuracy', stats.avg_accuracy != null ? Number(stats.avg_accuracy).toFixed(1) + '%' : '--');
            _setTextById('stat-avg-fatigue', stats.avg_fatigue != null ? Number(stats.avg_fatigue).toFixed(1) : '--');
            _setTextById('stat-improvement', stats.improvement_trend != null ? (Number(stats.improvement_trend) >= 0 ? '+' : '') + Number(stats.improvement_trend).toFixed(2) : '--');
        } else {
            // Compute basic stats from sessions
            var totalSessions = sessions.length;
            _setTextById('stat-total-sessions', totalSessions);

            if (totalSessions > 0) {
                var sumAcc = 0, countAcc = 0;
                var sumFat = 0, countFat = 0;

                sessions.forEach(function (s) {
                    if (s.accuracy_score != null) { sumAcc += Number(s.accuracy_score); countAcc++; }
                    if (s.fatigue_score != null) { sumFat += Number(s.fatigue_score); countFat++; }
                });

                _setTextById('stat-avg-accuracy', countAcc > 0 ? (sumAcc / countAcc).toFixed(1) + '%' : '--');
                _setTextById('stat-avg-fatigue', countFat > 0 ? (sumFat / countFat).toFixed(1) : '--');

                // Improvement: compare last session accuracy to first
                if (sessions.length >= 2) {
                    var sorted = sessions.slice().sort(function (a, b) {
                        return new Date(a.session_date || a.created_at || 0) - new Date(b.session_date || b.created_at || 0);
                    });
                    var first = Number(sorted[0].accuracy_score || 0);
                    var last = Number(sorted[sorted.length - 1].accuracy_score || 0);
                    var diff = last - first;
                    _setTextById('stat-improvement', (diff >= 0 ? '+' : '') + diff.toFixed(1) + '%');
                } else {
                    _setTextById('stat-improvement', 'N/A');
                }
            }
        }

        // Render charts
        if (sessions.length > 0) {
            var accCanvas = document.getElementById('accuracy-chart');
            var repCanvas = document.getElementById('rep-chart');
            var impCanvas = document.getElementById('improvement-chart');
            var distCanvas = document.getElementById('exercise-dist-chart');

            if (accCanvas) DashboardCharts.renderAccuracyChart(accCanvas, sessions);
            if (repCanvas) DashboardCharts.renderRepChart(repCanvas, sessions);
            if (impCanvas) DashboardCharts.renderImprovementChart(impCanvas, sessions);
            if (distCanvas) DashboardCharts.renderExerciseDistribution(distCanvas, sessions);
        }

        // Sessions table
        _renderSessionsTable(sessions);

        var countEl = document.getElementById('session-count');
        if (countEl) {
            countEl.textContent = sessions.length + ' session' + (sessions.length !== 1 ? 's' : '');
        }
    }

    function _renderSessionsTable(sessions) {
        var tbody = document.getElementById('sessions-tbody');
        if (!tbody) return;

        if (!sessions || sessions.length === 0) {
            tbody.innerHTML =
                '<tr><td colspan="7">' +
                '<div class="empty-state">' +
                '<div class="empty-icon">&#128203;</div>' +
                '<h3>No sessions yet</h3>' +
                '<p>VR sessions will appear here once completed.</p>' +
                '</div>' +
                '</td></tr>';
            return;
        }

        // Sort by date descending for display
        var sorted = sessions.slice().sort(function (a, b) {
            return new Date(b.session_date || b.created_at || 0) - new Date(a.session_date || a.created_at || 0);
        });

        var rows = sorted.map(function (s) {
            var accScore = s.accuracy_score != null ? Number(s.accuracy_score).toFixed(1) + '%' : '--';
            var accClass = s.accuracy_score != null ? _accuracyClass(s.accuracy_score) : '';

            return (
                '<tr>' +
                '<td class="cell-muted">' + _formatDate(s.session_date || s.created_at) + '</td>' +
                '<td>' + _escapeHtml(_formatExercise(s.exercise_type)) + '</td>' +
                '<td><span class="accuracy-indicator ' + accClass + '">' + accScore + '</span></td>' +
                '<td>' + (s.repetition_count != null ? s.repetition_count : '--') + '</td>' +
                '<td>' + (s.fatigue_score != null ? Number(s.fatigue_score).toFixed(1) : '--') + '</td>' +
                '<td>' + _formatDuration(s.duration_seconds || s.duration) + '</td>' +
                '<td class="table-actions">' +
                '<button class="btn btn-ghost btn-sm session-view-btn" data-session-id="' + _escapeHtml(s.id) + '" title="View Details">View</button>' +
                '<button class="btn btn-ghost btn-sm session-report-btn" data-session-id="' + _escapeHtml(s.id) + '" title="Download Report">Report</button>' +
                '</td>' +
                '</tr>'
            );
        });

        tbody.innerHTML = rows.join('');

        // Wire up view buttons
        tbody.querySelectorAll('.session-view-btn').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var sid = this.getAttribute('data-session-id');
                if (sid) window.location.hash = '#/session/' + sid;
            });
        });

        // Wire up report buttons
        tbody.querySelectorAll('.session-report-btn').forEach(function (btn) {
            btn.addEventListener('click', async function (e) {
                e.stopPropagation();
                var sid = this.getAttribute('data-session-id');
                if (!sid) return;
                try {
                    await DashboardAPI.downloadReport(sid);
                    _toast('Report download started.', 'success');
                } catch (err) {
                    _toast('Failed to download report: ' + err.message, 'error');
                }
            });
        });
    }

    function _wirePatientDetailEvents(patient, sessions) {
        // Back button
        var backBtn = document.getElementById('back-to-patients');
        if (backBtn) {
            backBtn.addEventListener('click', function (e) {
                e.preventDefault();
                window.location.hash = '#/patients';
            });
        }

        // Delete patient
        var deleteBtn = document.getElementById('delete-patient-btn');
        var confirmOverlay = document.getElementById('delete-confirm-overlay');
        var cancelDelete = document.getElementById('delete-cancel-btn');
        var confirmDelete = document.getElementById('delete-confirm-btn');

        if (deleteBtn && confirmOverlay) {
            deleteBtn.addEventListener('click', function () {
                confirmOverlay.classList.add('visible');
            });
        }

        if (cancelDelete && confirmOverlay) {
            cancelDelete.addEventListener('click', function () {
                confirmOverlay.classList.remove('visible');
            });
        }

        if (confirmOverlay) {
            confirmOverlay.addEventListener('click', function (e) {
                if (e.target === confirmOverlay) {
                    confirmOverlay.classList.remove('visible');
                }
            });
        }

        if (confirmDelete) {
            confirmDelete.addEventListener('click', async function () {
                confirmDelete.disabled = true;
                confirmDelete.textContent = 'Deleting...';
                try {
                    await DashboardAPI.deletePatient(patient.id);
                    _toast('Patient deleted successfully.', 'success');
                    window.location.hash = '#/patients';
                } catch (err) {
                    _toast('Failed to delete patient: ' + err.message, 'error');
                    if (confirmOverlay) confirmOverlay.classList.remove('visible');
                } finally {
                    confirmDelete.disabled = false;
                    confirmDelete.textContent = 'Delete Patient';
                }
            });
        }

        // Edit patient
        var editBtn = document.getElementById('edit-patient-btn');
        var editModal = document.getElementById('edit-patient-modal');
        var editCloseBtn = document.getElementById('edit-modal-close-btn');
        var editCancelBtn = document.getElementById('edit-modal-cancel-btn');
        var editSaveBtn = document.getElementById('edit-modal-save-btn');
        var editForm = document.getElementById('edit-patient-form');

        function openEditModal() {
            if (!editModal) return;
            // Populate fields with current patient data
            _setValueById('edit-patient-name', patient.name);
            _setValueById('edit-patient-age', patient.age);
            _setValueById('edit-patient-gender', patient.gender);
            _setValueById('edit-patient-condition', patient.condition);
            _setValueById('edit-patient-notes', patient.medical_notes || '');
            _setValueById('edit-patient-phone', patient.contact_phone || '');
            _setValueById('edit-patient-email', patient.contact_email || '');
            editModal.classList.add('visible');
        }

        function closeEditModal() {
            if (editModal) editModal.classList.remove('visible');
        }

        if (editBtn) editBtn.addEventListener('click', openEditModal);
        if (editCloseBtn) editCloseBtn.addEventListener('click', closeEditModal);
        if (editCancelBtn) editCancelBtn.addEventListener('click', closeEditModal);

        if (editModal) {
            editModal.addEventListener('click', function (e) {
                if (e.target === editModal) closeEditModal();
            });
        }

        if (editSaveBtn) {
            editSaveBtn.addEventListener('click', async function () {
                var name = document.getElementById('edit-patient-name').value.trim();
                var age = document.getElementById('edit-patient-age').value.trim();
                var gender = document.getElementById('edit-patient-gender').value;
                var condition = document.getElementById('edit-patient-condition').value.trim();

                if (!name || !age || !gender || !condition) {
                    _toast('Please fill in all required fields.', 'error');
                    return;
                }

                var data = {
                    name: name,
                    age: parseInt(age, 10),
                    gender: gender,
                    condition: condition,
                    medical_notes: document.getElementById('edit-patient-notes').value.trim(),
                    contact_phone: document.getElementById('edit-patient-phone').value.trim(),
                    contact_email: document.getElementById('edit-patient-email').value.trim(),
                };

                editSaveBtn.disabled = true;
                editSaveBtn.textContent = 'Saving...';

                try {
                    await DashboardAPI.updatePatient(patient.id, data);
                    _toast('Patient updated successfully.', 'success');
                    closeEditModal();
                    // Reload patient detail page
                    _loadPatientDetailPage(patient.id);
                } catch (err) {
                    _toast('Failed to update patient: ' + err.message, 'error');
                } finally {
                    editSaveBtn.disabled = false;
                    editSaveBtn.textContent = 'Save Changes';
                }
            });
        }
    }

    // ==================== Session Detail Page ====================

    async function _loadSessionDetailPage(sessionId) {
        _showLoader();

        try {
            var templatePromise = _fetchTemplate('pages/session-detail.html');
            var sessionPromise = DashboardAPI.getSession(sessionId);

            var results = await Promise.all([templatePromise, sessionPromise]);
            var html = results[0];
            var session = results[1];

            _setContent(html);
            _populateSessionDetail(session);
            _wireSessionDetailEvents(session);
        } catch (err) {
            _setContent(
                '<div class="empty-state">' +
                '<div class="empty-icon">&#9888;</div>' +
                '<h3>Failed to load session details</h3>' +
                '<p>' + _escapeHtml(err.message) + '</p>' +
                '<a class="back-link" href="#/patients">&#8592; Back to Patients</a>' +
                '</div>'
            );
        }
    }

    function _populateSessionDetail(session) {
        // Title and subtitle
        _setTextById('session-title', _formatExercise(session.exercise_type) + ' Session');
        _setTextById('session-subtitle', 'Session on ' + _formatDateTime(session.session_date || session.created_at));

        // Info grid values
        _setTextById('session-date', _formatDateTime(session.session_date || session.created_at));
        _setTextById('session-exercise', _formatExercise(session.exercise_type));
        _setTextById('session-duration', _formatDuration(session.duration_seconds || session.duration));
        _setTextById('session-accuracy', session.accuracy_score != null ? Number(session.accuracy_score).toFixed(1) + '%' : 'N/A');
        _setTextById('session-reps', session.repetition_count != null ? session.repetition_count : 'N/A');
        _setTextById('session-fatigue', session.fatigue_score != null ? Number(session.fatigue_score).toFixed(1) : 'N/A');
        _setTextById('session-respiratory', session.respiratory_rate != null ? Number(session.respiratory_rate).toFixed(1) + ' bpm' : 'N/A');
        _setTextById('session-improvement', session.improvement_index != null ? Number(session.improvement_index).toFixed(2) : 'N/A');

        // Color the accuracy value
        var accEl = document.getElementById('session-accuracy');
        if (accEl && session.accuracy_score != null) {
            var cls = _accuracyClass(session.accuracy_score);
            if (cls === 'high') accEl.style.color = 'var(--success)';
            else if (cls === 'medium') accEl.style.color = 'var(--warning)';
            else accEl.style.color = 'var(--danger)';
        }

        // Session chart
        var chartCanvas = document.getElementById('session-accuracy-chart');
        if (chartCanvas) {
            DashboardCharts.renderSessionAccuracyChart(chartCanvas, session);
        }

        // Feedback log
        var feedbackList = document.getElementById('feedback-list');
        if (feedbackList) {
            var feedbackData = session.feedback_log || session.feedback || [];
            if (Array.isArray(feedbackData) && feedbackData.length > 0) {
                var items = feedbackData.map(function (entry) {
                    var msg = typeof entry === 'string' ? entry : (entry.message || entry.text || JSON.stringify(entry));
                    var timestamp = entry.timestamp ? '<span class="text-muted" style="font-size:0.78rem;margin-left:8px;">' + _formatDateTime(entry.timestamp) + '</span>' : '';
                    return (
                        '<li>' +
                        '<span class="feedback-icon">&#9679;</span>' +
                        '<span>' + _escapeHtml(msg) + timestamp + '</span>' +
                        '</li>'
                    );
                });
                feedbackList.innerHTML = items.join('');
            } else {
                feedbackList.innerHTML = '<li class="text-muted">No feedback recorded for this session.</li>';
            }
        }

        // Track patient ID for back navigation
        if (session.patient_id) {
            _currentPatientId = session.patient_id;
        }
    }

    function _wireSessionDetailEvents(session) {
        // Back button
        var backBtn = document.getElementById('back-to-patient');
        if (backBtn) {
            backBtn.addEventListener('click', function (e) {
                e.preventDefault();
                var pid = session.patient_id || _currentPatientId;
                if (pid) {
                    window.location.hash = '#/patient/' + pid;
                } else {
                    window.location.hash = '#/patients';
                }
            });
        }

        // Download report
        var downloadBtn = document.getElementById('download-report-btn');
        if (downloadBtn) {
            downloadBtn.addEventListener('click', async function () {
                downloadBtn.disabled = true;
                downloadBtn.textContent = 'Downloading...';
                try {
                    await DashboardAPI.downloadReport(session.id);
                    _toast('Report download started.', 'success');
                } catch (err) {
                    _toast('Failed to download report: ' + err.message, 'error');
                } finally {
                    downloadBtn.disabled = false;
                    downloadBtn.textContent = 'Download PDF Report';
                }
            });
        }
    }

    // ==================== Small DOM helpers ====================

    function _setTextById(id, text) {
        var el = document.getElementById(id);
        if (el) el.textContent = text != null ? text : '';
    }

    function _setValueById(id, value) {
        var el = document.getElementById(id);
        if (el) el.value = value != null ? value : '';
    }

    function _capitalizeFirst(str) {
        if (!str) return '';
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    // ==================== Global Event Wiring ====================

    function _wireGlobalEvents() {
        // Logout button
        var logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', function (e) {
                e.preventDefault();
                Auth.logout();
            });
        }

        // Sidebar navigation items
        var navItems = document.querySelectorAll('.sidebar-nav .nav-item[data-route]');
        navItems.forEach(function (item) {
            item.addEventListener('click', function (e) {
                e.preventDefault();
                var route = this.getAttribute('data-route');
                if (route) window.location.hash = route;
            });
        });

        // Mobile menu toggle
        var mobileToggle = document.getElementById('mobile-menu-toggle');
        var sidebar = document.getElementById('sidebar');
        var backdrop = document.getElementById('sidebar-backdrop');

        if (mobileToggle && sidebar) {
            mobileToggle.addEventListener('click', function () {
                sidebar.classList.toggle('open');
                if (backdrop) backdrop.classList.toggle('visible');
            });
        }

        if (backdrop) {
            backdrop.addEventListener('click', function () {
                if (sidebar) sidebar.classList.remove('open');
                backdrop.classList.remove('visible');
            });
        }

        // Close mobile sidebar on navigation
        window.addEventListener('hashchange', function () {
            if (sidebar) sidebar.classList.remove('open');
            if (backdrop) backdrop.classList.remove('visible');
        });
    }

    // ==================== Initialization ====================

    function init() {
        // Apply Chart.js dark theme defaults
        DashboardCharts.applyGlobalDefaults();

        // Wire up global elements
        _wireGlobalEvents();

        // Listen for hash changes
        window.addEventListener('hashchange', _route);

        // Initial route
        _route();
    }

    // Boot the application when the DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Public API (mostly for debugging)
    return {
        init: init,
    };
})();
