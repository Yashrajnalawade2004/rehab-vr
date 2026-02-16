/* ============================================================
   RehabVR Dashboard - Authentication Module
   ============================================================ */

const Auth = (function () {
    'use strict';

    const API_BASE = 'http://localhost:8000';

    // Token stored in memory only -- never persisted to localStorage or cookies
    let _accessToken = null;
    let _refreshToken = null;
    let _user = null;

    /**
     * Attempt login with email and password.
     * On success stores tokens in memory and returns the user object.
     * On failure throws an error with a descriptive message.
     */
    async function login(email, password) {
        const response = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });

        if (!response.ok) {
            let message = 'Login failed. Please check your credentials.';
            try {
                const errBody = await response.json();
                if (errBody.detail) {
                    message = typeof errBody.detail === 'string'
                        ? errBody.detail
                        : JSON.stringify(errBody.detail);
                }
            } catch (_) {
                // response was not JSON -- use default message
            }
            throw new Error(message);
        }

        const data = await response.json();
        _accessToken = data.access_token;
        _refreshToken = data.refresh_token || null;
        _user = data.user || null;

        return _user;
    }

    /**
     * Logout: clear tokens from memory and optionally call backend logout.
     */
    async function logout() {
        try {
            if (_accessToken) {
                await fetch(`${API_BASE}/auth/logout`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${_accessToken}`,
                    },
                });
            }
        } catch (_) {
            // Ignore errors on logout network call
        }

        _accessToken = null;
        _refreshToken = null;
        _user = null;

        // Navigate to login page
        window.location.hash = '#/login';
    }

    /**
     * Return the current access token (or null).
     */
    function getToken() {
        return _accessToken;
    }

    /**
     * Return the current user object (or null).
     */
    function getUser() {
        return _user;
    }

    /**
     * Check whether the user appears to be authenticated.
     * This does NOT verify the token server-side -- that happens on API calls.
     */
    function isAuthenticated() {
        return _accessToken !== null;
    }

    /**
     * Handle an HTTP 401 response: clear state and redirect to login.
     */
    function handleUnauthorized() {
        _accessToken = null;
        _refreshToken = null;
        _user = null;
        window.location.hash = '#/login';
    }

    /**
     * Fetch the current user profile from the backend (GET /auth/me).
     * Useful for validating the token is still valid on app startup.
     */
    async function fetchCurrentUser() {
        if (!_accessToken) return null;

        const response = await fetch(`${API_BASE}/auth/me`, {
            headers: {
                'Authorization': `Bearer ${_accessToken}`,
            },
        });

        if (response.status === 401) {
            handleUnauthorized();
            return null;
        }

        if (!response.ok) return null;

        const data = await response.json();
        _user = data;
        return _user;
    }

    /**
     * Register a new doctor account via Supabase Auth.
     * On success stores tokens in memory and returns the user object.
     */
    async function signup(email, password) {
        const response = await fetch(`${API_BASE}/auth/signup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });

        if (!response.ok) {
            let message = 'Signup failed. Please try again.';
            try {
                const errBody = await response.json();
                if (errBody.detail) {
                    message = typeof errBody.detail === 'string'
                        ? errBody.detail
                        : JSON.stringify(errBody.detail);
                }
            } catch (_) {
                // response was not JSON
            }
            throw new Error(message);
        }

        const data = await response.json();
        // If the backend returns tokens on signup, store them
        if (data.access_token) {
            _accessToken = data.access_token;
            _refreshToken = data.refresh_token || null;
            _user = data.user || null;
        }

        return data;
    }

    /**
     * Wire up the signup form. Call this after the signup page HTML is in the DOM.
     * Expects elements: #signup-form, #signup-email, #signup-password, #signup-confirm, #signup-error
     */
    function initSignupForm() {
        const form = document.getElementById('signup-form');
        const errorEl = document.getElementById('signup-error');

        if (!form) return;

        form.addEventListener('submit', async function (e) {
            e.preventDefault();

            const email = document.getElementById('signup-email').value.trim();
            const password = document.getElementById('signup-password').value;
            const confirm = document.getElementById('signup-confirm').value;

            if (!email || !password) {
                showError(errorEl, 'Please enter both email and password.');
                return;
            }

            if (password.length < 6) {
                showError(errorEl, 'Password must be at least 6 characters.');
                return;
            }

            if (password !== confirm) {
                showError(errorEl, 'Passwords do not match.');
                return;
            }

            const submitBtn = form.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Creating account...';
            hideError(errorEl);

            try {
                await signup(email, password);
                // If tokens were returned, go straight to dashboard
                if (_accessToken) {
                    window.location.hash = '#/patients';
                } else {
                    // Otherwise, redirect to login with a success message
                    window.location.hash = '#/login';
                    setTimeout(function () {
                        var loginErr = document.getElementById('login-error');
                        if (loginErr) {
                            loginErr.textContent = 'Account created! Please sign in.';
                            loginErr.classList.add('visible');
                            loginErr.style.background = 'rgba(0, 212, 255, 0.1)';
                            loginErr.style.borderColor = 'var(--accent)';
                            loginErr.style.color = 'var(--accent)';
                        }
                    }, 100);
                }
            } catch (err) {
                showError(errorEl, err.message);
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        });
    }

    /**
     * Wire up the login form.  Call this after the login page HTML is in the DOM.
     * Expects elements: #login-form, #login-email, #login-password, #login-error
     */
    function initLoginForm() {
        const form = document.getElementById('login-form');
        const errorEl = document.getElementById('login-error');

        if (!form) return;

        form.addEventListener('submit', async function (e) {
            e.preventDefault();

            const email = document.getElementById('login-email').value.trim();
            const password = document.getElementById('login-password').value;

            if (!email || !password) {
                showError(errorEl, 'Please enter both email and password.');
                return;
            }

            // Disable submit button while loading
            const submitBtn = form.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Signing in...';
            hideError(errorEl);

            try {
                await login(email, password);
                window.location.hash = '#/patients';
            } catch (err) {
                showError(errorEl, err.message);
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        });
    }

    function showError(el, message) {
        if (!el) return;
        el.textContent = message;
        el.classList.add('visible');
    }

    function hideError(el) {
        if (!el) return;
        el.textContent = '';
        el.classList.remove('visible');
    }

    // Public API
    return {
        login,
        signup,
        logout,
        getToken,
        getUser,
        isAuthenticated,
        handleUnauthorized,
        fetchCurrentUser,
        initLoginForm,
        initSignupForm,
    };
})();
