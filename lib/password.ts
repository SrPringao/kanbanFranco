import "server-only";
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { matchSecret } from "./session";

const scrypt = promisify(scryptCb) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;

/** Formato: scrypt:<salt hex>:<hash hex>. Sin "$" para que Docker Compose no lo interpole. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string) {
  const stored = process.env.APP_PASSWORD_HASH;
  if (stored) {
    const [scheme, saltHex, hashHex] = stored.split(":");
    if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
    const expected = Buffer.from(hashHex, "hex");
    const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
  // Compatibilidad: contraseña en texto plano (APP_PASSWORD).
  const plain = process.env.APP_PASSWORD;
  if (!plain) return false;
  return matchSecret(password, plain);
}

export function passwordConfigured() {
  return Boolean(process.env.APP_PASSWORD_HASH || process.env.APP_PASSWORD);
}
