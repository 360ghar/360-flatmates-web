const COUNTRY_CODE = "+91";
/** What `normalizePhone` gives for a complete number. */
export const INDIAN_PHONE_RE = /^\+91\d{10}$/;

/** An in-app path to open, or /home when `raw` is not one. */
export function resolveRedirect(raw: string | null): string {
  // A browser drops tabs and line breaks from a URL, so drop them before the check.
  const path = (raw ?? "").replace(/[\t\n\r]/g, "");
  // Same-origin paths only: "//x" and "/\\x" are protocol-relative in browsers (W29).
  return /^\/(?![/\\])/.test(path) ? path : "/home";
}

export function normalizePhone(raw: string): string {
  // Drop a prefix only in front of ten digits: a local number can start with 91 too.
  const digits = raw.replace(/\D/g, "").replace(/^(?:(?:00)?91)?0?(?=\d{10}$)/, "");
  return `${COUNTRY_CODE}${digits}`;
}
