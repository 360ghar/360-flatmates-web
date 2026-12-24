import { detectIdentifierChannel, type IdentifierChannel } from "@/lib/api/auth";
import { INDIAN_PHONE_RE, normalizePhone } from "@/lib/redirect";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The channel of a typed identifier, and the value to send: E.164 phone or trimmed email. */
export function resolveIdentifier(raw: string): { channel: IdentifierChannel; value: string } {
  const channel = detectIdentifierChannel(raw);
  return { channel, value: channel === "phone" ? normalizePhone(raw) : raw.trim() };
}

/**
 * Copy for a malformed identifier, or null. Checked before the request, because
 * `/auth/identifier-status` answers a malformed value with a 422. Text such as
 * "abc" counts as an email, so it needs the check too.
 */
export function identifierError(raw: string): string | null {
  const { channel, value } = resolveIdentifier(raw);
  if (channel === "email") return EMAIL_RE.test(value) ? null : "Please enter a valid email address.";
  return INDIAN_PHONE_RE.test(value) ? null : "Please enter a valid 10-digit phone number.";
}
