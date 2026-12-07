import axiosInstance from './axiosInstance';
import {
  saveAuthSession,
  clearAuthSession,
} from '../utils/authStorage';

/**
 * Signup API — creates a pending registration (admin approval required).
 * payload: { name, email, password, role, ... }
 */
export async function signup(payload) {
    const res = await axiosInstance.post('/users/register', payload);
    return res.data;
}

export async function getMe() {
    const res = await axiosInstance.get('/auth/me');
    return res.data;
}

/**
 * Login API — single /auth/login call (no pre-logout / post-/me waterfall).
 * payload: { email, password }
 */
export async function login(payload, rememberMe = false) {
    clearAuthSession();

    const res = await axiosInstance.post("/auth/login", {
        email: String(payload?.email || "").trim().toLowerCase(),
        password: payload?.password,
    });
    const data = res.data || {};
    const user = data.user || null;

    if (!user) {
        throw new Error(data.msg || data.message || "Login succeeded but user data is missing");
    }

    saveAuthSession({
        user,
        rememberMe,
        accessToken: data.accessToken || null,
        refreshToken: data.refreshToken || null,
    });

    return {
        ...data,
        user,
        role: user.role || data.role,
    };
}

/**
 * Forgot Password API
 * payload: { email }
 */
export async function forgotPassword(payload) {
    const res = await axiosInstance.post("/auth/forgot-password", {
        email: String(payload?.email || "").trim().toLowerCase(),
    });
    return res.data;
}

/**
 * Request a passwordless magic login link.
 * payload: { email }
 */
export async function requestMagicLogin(payload) {
    const res = await axiosInstance.post("/auth/magic-login", {
        email: String(payload?.email || "").trim().toLowerCase(),
    });
    return res.data;
}

/**
 * Consume magic login token and establish session (same shape as login()).
 */
export async function verifyMagicLogin(token, rememberMe = true) {
    clearAuthSession();

    const res = await axiosInstance.post(`/auth/magic-login/${token}`);
    const data = res.data || {};
    const user = data.user || null;

    if (!user) {
        throw new Error(data.msg || data.message || "Login succeeded but user data is missing");
    }

    saveAuthSession({ user, rememberMe });

    return {
        ...data,
        user,
        role: user.role || data.role,
    };
}

/**
 * Reset Password API
 * payload: { password }
 */
export async function resetPassword(payload, token) {
    const res = await axiosInstance.post(`/auth/reset-password/${token || payload.token}`, payload);
    return res.data;
}

/**
 * Logout: clears server cookies & client auth storage
 */
export async function logout() {
    try {
        await axiosInstance.post("/auth/logout");
    } catch {
        // ignore errors on logout request
    }
    clearAuthSession();
}
