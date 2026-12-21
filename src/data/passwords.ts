/** Password hashing with scrypt from node:crypto (ADR 0008). The stored form is
 *  `scrypt$<salt>$<hash>` in base64url; the salt is random per password. */
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

/** Constant-time check. A missing hash still costs one derivation, so the
 *  answer time does not tell an unknown e-mail from a wrong password. */
export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const parts = (stored ?? "").split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    await derive(password, Buffer.alloc(16));
    return false;
  }
  const expected = Buffer.from(parts[2], "base64url");
  const actual = await derive(password, Buffer.from(parts[1], "base64url"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
