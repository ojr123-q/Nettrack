/**
 * Signed links (so buttons in emails work without logging in).
 *
 * A token is some JSON (e.g. which message to approve and when the link
 * expires) plus a signature made with APP_SECRET. Anyone can read a token,
 * but nobody can create or change one without the secret.
 */
import crypto from "node:crypto";

export type ApprovalToken = { t: "approve"; m: string; exp: number };
export type UnsubscribeToken = { t: "unsub"; c: string; e: string };
/** Phase 3: a payment link you send a client so they can subscribe without logging in. */
export type PayToken = { t: "pay"; c: string; exp: number };
export type TokenPayload = ApprovalToken | UnsubscribeToken | PayToken;

const b64 = (buf: Buffer) => buf.toString("base64url");

function sign(data: string, secret: string): string {
  return b64(crypto.createHmac("sha256", secret).update(data).digest());
}

export function createToken(payload: TokenPayload, secret: string): string {
  const data = b64(Buffer.from(JSON.stringify(payload)));
  return `${data}.${sign(data, secret)}`;
}

/** Returns the payload if the token is genuine and not expired, otherwise null. */
export function verifyToken(token: string, secret: string, now = Date.now()): TokenPayload | null {
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expected = sign(data, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as TokenPayload;
    if ((payload.t === "approve" || payload.t === "pay") && payload.exp < now) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Approval links last 72 hours. */
export function approvalToken(messageId: string, secret: string, now = Date.now()): string {
  return createToken({ t: "approve", m: messageId, exp: now + 72 * 3600 * 1000 }, secret);
}

export function unsubscribeToken(clientId: string, email: string, secret: string): string {
  return createToken({ t: "unsub", c: clientId, e: email.toLowerCase() }, secret);
}

/** Payment links last 14 days. */
export function payToken(clientId: string, secret: string, now = Date.now()): string {
  return createToken({ t: "pay", c: clientId, exp: now + 14 * 24 * 3600 * 1000 }, secret);
}
