import { randomBytes } from "node:crypto";

const PREFIX = "GYM360:M:";

// A new random secret, e.g. "k3J9xQ..." (no personal information)
export function newQrToken(): string {
  return randomBytes(16).toString("base64url");
}

// What is stored inside the QR image
export function qrPayload(token: string): string {
  return `${PREFIX}${token}`;
}

// Reads a scanned QR. Returns the secret, or null if it isn't a GYM360 card.
export function parseQrPayload(text: string): string | null {
  const value = text.trim();
  if (!value.startsWith(PREFIX)) return null;
  const token = value.slice(PREFIX.length);
  return /^[A-Za-z0-9_-]{16,64}$/.test(token) ? token : null;
}