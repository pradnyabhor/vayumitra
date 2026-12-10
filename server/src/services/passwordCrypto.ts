import crypto from "node:crypto";

/** Hashes a password with a per-user random salt using Node scrypt. */
export function hashScryptPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(password, salt, 64);
  return `${salt}:${derivedKey.toString("hex")}`;
}

/** Verifies a plaintext password against a stored `salt:hash` string in constant time. */
export function verifyScryptPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const keyBuffer = Buffer.from(key, "hex");
  const derivedKey = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedKey.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedKey);
}

/** Computes a SHA-256 hex digest for opaque session or invitation tokens. */
export function hashSha256Token(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
