// Shared by browser forms, server validation, and account-management scripts.
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PASSWORD_BYTES = 72;

/** @param {string} password */
export function isRetiredDemoPassword(password) {
  return ["admin123", "user123"].includes(password.trim());
}
