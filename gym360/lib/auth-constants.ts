export const SESSION_COOKIE = "gym360_session";

// Logged out automatically after 2 hours of no activity
export const IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000;

// Must log in again after 12 hours, even if active
export const ABSOLUTE_TIMEOUT_MS = 12 * 60 * 60 * 1000;