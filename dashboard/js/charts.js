/* ============================================================
   RehabVR Dashboard - Chart Rendering Module (Chart.js)
   ============================================================ */

const DashboardCharts = (function () {
    'use strict';

    // Keep track of chart instances so we can destroy before re-rendering
    const _instances = {};

    // Color palette matching the dark theme
    const COLORS = {
        cyan: '#00d4ff',
        cyanDim: 'rgba(0, 212, 255, 0.15)',
        cyanMid: 'rgba(0, 212, 255, 0.4)',
        teal: '#00b8e0',
        green: '#00e676',
        greenDim: 'rgba(0, 230, 118, 0.15)',
        yellow: '#ffab00',
        yellowDim: 'rgba(255, 171, 0, 0.15)',
        red: '#ff5252',
        redDim: 'rgba(255, 82, 82, 0.15)',
        purple: '#b388ff',
        purpleDim: 'rgba(179, 136, 255, 0.15)',
        blue: '#448aff',
        blueDim: 'rgba(68, 138, 255, 0.15)',
        orange: '#ff9100',
        orangeDim: 'rgba(255, 145, 0, 0.15)',
        gridLine: 'rgba(42, 42, 64, 0.5)',
        tickLabel: '#9898b0',
        cardBg: '#1a1a2e',
    };

    // Doughnut palette
    const DOUGHNUT_COLORS = [COLORS.cyan, COLORS.green, COLORS.yellow, COLORS.purple, COLORS.orange, COLORS.blue, COLORS.red];
    const DOUGHNUT_HOVER = [COLORS.teal, '#00c853', '#ffc400', '#9c64ff', '#ff6d00', '#2979ff', '#ff1744'];

    /**
     * Global Chart.js defaults for the dark theme.
     * Call this once when the app initializes.
     */
    function applyGlobalDefaults() {
        if (typeof Chart === 'undefined') return;

        Chart.defaults.color = COLORS.tickLabel;
        Chart.defaults.borderColor = COLORS.gridLine;
        Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        Chart.defaults.font.size = 12;
        Chart.defaults.plugins.legend.labels.usePointStyle = true;
        Chart.defaults.plugins.legend.labels.padding = 16;
        Chart.defaults.plugins.tooltip.backgroundColor = '#1a1a2e';
        Chart.defaults.plugins.tooltip.titleColor = '#f0f0ff';
        Chart.defaults.plugins.tooltip.bodyColor = '#e8e8f0';
        Chart.defaults.plugins.tooltip.borderColor = 'rgba(0, 212, 255, 0.25)';
        Chart.defaults.plugins.tooltip.borderWidth = 1;
        Chart.defaults.plugins.tooltip.cornerRadius = 8;
        Chart.defaults.plugins.tooltip.padding = 10;
        Chart.defaults.animation.duration = 600;
    }

    /**
     * Destroy an existing chart on a canvas if present.
     */
    function _destroy(canvasId) {
        if (_instances[canvasId]) {
            _instances[canvasId].destroy();
            delete _instances[canvasId];
        }
    }

    /**
     * Format a date string for chart labels.
     * Accepts ISO date strings or timestamps and returns short date.
     */
    function _formatDate(dateStr) {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return String(dateStr);
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${months[d.getMonth()]} ${d.getDate()}`;
    }

    /**
     * Format exercise type for display.
     */
    function _formatExercise(type) {
        const map = {
            squats: 'Squats',
            suryanamaskar: 'Surya Namaskar',
            knee_rehab: 'Knee Rehab',
            balance: 'Balance',
        };
        return map[type] || type;
    }

    /**
     * Sort sessions by date ascending for chart rendering.
     */
    function _sortByDate(sessions) {
        return [...sessions].sort((a, b) => {
            const da = new Date(a.session_date || a.created_at || 0);
            const db = new Date(b.session_date || b.created_at || 0);
            return da - db;
        });
    }

    // ==================== Chart Renderers ====================

    /**
     * Render an accuracy over time line chart.
     * @param {HTMLCanvasElement} canvas
     * @param {Array} sessions - array of session objects
     */
    function renderAccuracyChart(canvas, sessions) {
        if (!canvas || !sessions) return null;
        _destroy(canvas.id);

        const sorted = _sortByDate(sessions);
        const labels = sorted.map(s => _formatDate(s.session_date || s.created_at));
        const data = sorted.map(s => s.accuracy_score != null ? Number(s.accuracy_score) : 0);

        const chart = new Chart(canvas, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Accuracy (%)',
                    data,
                    borderColor: COLORS.cyan,
                    backgroundColor: COLORS.cyanDim,
                    borderWidth: 2.5,
                    pointBackgroundColor: COLORS.cyan,
                    pointBorderColor: COLORS.cyan,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    tension: 0.35,
                    fill: true,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    intersect: false,
                    mode: 'index',
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function (ctx) {
                                return `Accuracy: ${ctx.parsed.y.toFixed(1)}%`;
                            },
                        },
                    },
                },
                scales: {
                    x: {
                        grid: { color: COLORS.gridLine, drawBorder: false },
                        ticks: { color: COLORS.tickLabel, maxRotation: 45, autoSkipPadding: 12 },
                    },
                    y: {
                        min: 0,
                        max: 100,
                        grid: { color: COLORS.gridLine, drawBorder: false },
                        ticks: {
                            color: COLORS.tickLabel,
                            callback: function (v) { return v + '%'; },
                            stepSize: 20,
                        },
                    },
                },
            },
        });

        _instances[canvas.id] = chart;
        return chart;
    }

    /**
     * Render a repetitions per session bar chart.
     * @param {HTMLCanvasElement} canvas
     * @param {Array} sessions
     */
    function renderRepChart(canvas, sessions) {
        if (!canvas || !sessions) return null;
        _destroy(canvas.id);

        const sorted = _sortByDate(sessions);
        const labels = sorted.map(s => _formatDate(s.session_date || s.created_at));
        const data = sorted.map(s => s.repetition_count != null ? Number(s.repetition_count) : 0);

        const chart = new Chart(canvas, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Reps',
                    data,
                    backgroundColor: COLORS.cyanMid,
                    hoverBackgroundColor: COLORS.cyan,
                    borderColor: COLORS.cyan,
                    borderWidth: 1,
                    borderRadius: 4,
                    borderSkipped: false,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    intersect: false,
                    mode: 'index',
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function (ctx) {
                                return `Reps: ${ctx.parsed.y}`;
                            },
                        },
                    },
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { color: COLORS.tickLabel, maxRotation: 45, autoSkipPadding: 12 },
                    },
                    y: {
                        beginAtZero: true,
                        grid: { color: COLORS.gridLine, drawBorder: false },
                        ticks: { color: COLORS.tickLabel, precision: 0 },
                    },
                },
            },
        });

        _instances[canvas.id] = chart;
        return chart;
    }

    /**
     * Render an improvement index trend line chart.
     * @param {HTMLCanvasElement} canvas
     * @param {Array} sessions
     */
    function renderImprovementChart(canvas, sessions) {
        if (!canvas || !sessions) return null;
        _destroy(canvas.id);

        const sorted = _sortByDate(sessions);
        const labels = sorted.map(s => _formatDate(s.session_date || s.created_at));
        const data = sorted.map(s => s.improvement_index != null ? Number(s.improvement_index) : 0);

        const chart = new Chart(canvas, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Improvement Index',
                    data,
                    borderColor: COLORS.green,
                    backgroundColor: COLORS.greenDim,
                    borderWidth: 2.5,
                    pointBackgroundColor: COLORS.green,
                    pointBorderColor: COLORS.green,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    tension: 0.35,
                    fill: true,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    intersect: false,
                    mode: 'index',
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function (ctx) {
                                return `Improvement: ${ctx.parsed.y.toFixed(2)}`;
                            },
                        },
                    },
                },
                scales: {
                    x: {
                        grid: { color: COLORS.gridLine, drawBorder: false },
                        ticks: { color: COLORS.tickLabel, maxRotation: 45, autoSkipPadding: 12 },
                    },
                    y: {
                        grid: { color: COLORS.gridLine, drawBorder: false },
                        ticks: { color: COLORS.tickLabel },
                    },
                },
            },
        });

        _instances[canvas.id] = chart;
        return chart;
    }

    /**
     * Render an exercise type distribution doughnut chart.
     * @param {HTMLCanvasElement} canvas
     * @param {Array} sessions
     */
    function renderExerciseDistribution(canvas, sessions) {
        if (!canvas || !sessions) return null;
        _destroy(canvas.id);

        // Count sessions by exercise type
        const counts = {};
        sessions.forEach(s => {
            const type = s.exercise_type || 'unknown';
            counts[type] = (counts[type] || 0) + 1;
        });

        const labels = Object.keys(counts).map(k => _formatExercise(k));
        const data = Object.values(counts);
        const bgColors = labels.map((_, i) => DOUGHNUT_COLORS[i % DOUGHNUT_COLORS.length]);
        const hoverColors = labels.map((_, i) => DOUGHNUT_HOVER[i % DOUGHNUT_HOVER.length]);

        const chart = new Chart(canvas, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data,
                    backgroundColor: bgColors,
                    hoverBackgroundColor: hoverColors,
                    borderColor: COLORS.cardBg,
                    borderWidth: 3,
                    hoverOffset: 6,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '65%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: COLORS.tickLabel,
                            padding: 16,
                            usePointStyle: true,
                            pointStyleWidth: 10,
                        },
                    },
                    tooltip: {
                        callbacks: {
                            label: function (ctx) {
                                const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                                const pct = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : 0;
                                return `${ctx.label}: ${ctx.parsed} sessions (${pct}%)`;
                            },
                        },
                    },
                },
            },
        });

        _instances[canvas.id] = chart;
        return chart;
    }

    /**
     * Render a single-session accuracy visualization.
     * If accuracy data over time is available in keypoints_log, show that.
     * Otherwise show a gauge-like display.
     * @param {HTMLCanvasElement} canvas
     * @param {Object} session - single session object
     */
    function renderSessionAccuracyChart(canvas, session) {
        if (!canvas || !session) return null;
        _destroy(canvas.id);

        // If the session has keypoints_log with per-frame data, extract accuracy-like scores.
        // Otherwise, display a simple bar with the overall accuracy.
        let labels, data;
        const kLog = session.keypoints_log;

        if (Array.isArray(kLog) && kLog.length > 0 && typeof kLog[0] === 'object' && kLog[0].accuracy_score != null) {
            // keypoints_log contains frame-level accuracy
            labels = kLog.map((_, i) => `Frame ${i + 1}`);
            data = kLog.map(f => Number(f.accuracy_score));
        } else {
            // Show a single-bar representation
            labels = [_formatExercise(session.exercise_type || 'Session')];
            data = [Number(session.accuracy_score || 0)];

            const chart = new Chart(canvas, {
                type: 'bar',
                data: {
                    labels,
                    datasets: [{
                        label: 'Accuracy (%)',
                        data,
                        backgroundColor: [
                            data[0] >= 80 ? COLORS.green :
                                data[0] >= 50 ? COLORS.yellow :
                                    COLORS.red
                        ],
                        borderRadius: 6,
                        barPercentage: 0.4,
                    }],
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    indexAxis: 'y',
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: function (ctx) {
                                    return `Accuracy: ${ctx.parsed.x.toFixed(1)}%`;
                                },
                            },
                        },
                    },
                    scales: {
                        x: {
                            min: 0,
                            max: 100,
                            grid: { color: COLORS.gridLine, drawBorder: false },
                            ticks: {
                                color: COLORS.tickLabel,
                                callback: function (v) { return v + '%'; },
                            },
                        },
                        y: {
                            grid: { display: false },
                            ticks: { color: COLORS.tickLabel },
                        },
                    },
                },
            });

            _instances[canvas.id] = chart;
            return chart;
        }

        // Line chart for frame-level accuracy
        const chart = new Chart(canvas, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Accuracy (%)',
                    data,
                    borderColor: COLORS.cyan,
                    backgroundColor: COLORS.cyanDim,
                    borderWidth: 2,
                    pointRadius: 0,
                    pointHoverRadius: 4,
                    tension: 0.3,
                    fill: true,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { intersect: false, mode: 'index' },
                plugins: {
                    legend: { display: false },
                },
                scales: {
                    x: {
                        display: false,
                    },
                    y: {
                        min: 0,
                        max: 100,
                        grid: { color: COLORS.gridLine, drawBorder: false },
                        ticks: {
                            color: COLORS.tickLabel,
                            callback: function (v) { return v + '%'; },
                        },
                    },
                },
            },
        });

        _instances[canvas.id] = chart;
        return chart;
    }

    /**
     * Destroy all chart instances.
     */
    function destroyAll() {
        Object.keys(_instances).forEach(id => {
            _instances[id].destroy();
            delete _instances[id];
        });
    }

    // Public API
    return {
        applyGlobalDefaults,
        renderAccuracyChart,
        renderRepChart,
        renderImprovementChart,
        renderExerciseDistribution,
        renderSessionAccuracyChart,
        destroyAll,
    };
})();
