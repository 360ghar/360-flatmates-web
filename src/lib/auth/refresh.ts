import { getSupabaseBrowserClient, signOutBrowserSession } from "@/lib/supabase/client";
import { setAccessToken } from "@/lib/api";
import { authSessionLifecycle } from "./session-lifecycle";

// Routes where an unauthenticated user is expected. Recovering (sign-out +
// redirect to /login) on these would either loop or yank users off pages they
// are allowed to view anonymously, so we skip them.
const AUTH_PATH_PREFIXES = ["/login", "/signup", "/forgot-password", "/auth/"];

// Sign-out waits for a lock and a request. Do not strand the user behind either.
const SIGN_OUT_LIMIT_MS = 5_000;

// Fire-once guard so a burst of failed refreshes only triggers one recovery.
let recovering = false;

// In-flight mutex: the single dedupe point for all callers. N concurrent
// callers share one refresh promise; this prevents racing refreshSession()
// calls that increase the chance of tripping Supabase refresh-token reuse
// detection.
let inflight: Promise<string | null> | null = null;

function isRecoverableAuthError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const code = String((err as { code?: unknown }).code ?? "");
  const message = String((err as { message?: unknown }).message ?? "");
  // Supabase surfaces dead-session failures with codes/messages mentioning
  // session, refresh token, jwt, or expiry. Network and 5xx errors do not
  // match, so transient failures leave the user in place to retry.
  return (
    /session|refresh|token|jwt|expired|invalid/i.test(code) ||
    /session|refresh|token|jwt|expired|invalid/i.test(message)
  );
}

/**
 * Clear the session, then route the user to /login with a redirect target.
 *
 * Called when the session is dead (reuse detection, admin revoke, inactivity
 * timeout) and when the backend reports a deactivated account, whose session
 * is still valid. Leaving before the sign-out ends would keep that session.
 */
export async function recoverDeadSession(): Promise<void> {
  if (recovering) return;
  const { pathname, search } = window.location;
  if (AUTH_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return;
  recovering = true;
  await Promise.race([
    signOutBrowserSession(),
    new Promise((resolve) => setTimeout(resolve, SIGN_OUT_LIMIT_MS))
  ]).catch(() => undefined);
  const redirect = encodeURIComponent(`${pathname}${search}`);
  window.location.assign(`/login?redirect=${redirect}`);
}

/**
 * The single source of truth for refreshing the access token.
 *
 * Dedupes concurrent callers onto one in-flight refreshSession() call, writes
 * the new token via the one authorized setter, and triggers recovery when the
 * session is dead.
 *
 * Returns the new access token on success, or `null` if the session could
 * not be refreshed (caller should treat the request as failed; recovery has
 * already been initiated if the failure is unrecoverable).
 *
 * @internal — consumed by providers.tsx as the API client 401 handler.
 */
export function refreshAccessToken(): Promise<string | null> {
  if (authSessionLifecycle.signingOut) return Promise.resolve(null);
  if (inflight) return inflight;
  const sessionRevision = authSessionLifecycle.revision;

  inflight = (async () => {
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.auth.refreshSession();
      if (!authSessionLifecycle.isCurrent(sessionRevision)) return null;
      if (error) throw error;
      const newToken = data.session?.access_token ?? null;
      if (newToken) {
        setAccessToken(newToken);
      } else {
        // refresh resolved but produced no session: the session is gone
        // (e.g. backend returned 401 on the next call, or reuse detection
        // already revoked it). Recover by signing out and routing to /login.
        void recoverDeadSession();
      }
      return newToken;
    } catch (err) {
      if (!authSessionLifecycle.isCurrent(sessionRevision)) return null;
      // Recover only when the failure indicates a dead session. Transient
      // errors (network, 5xx) leave the user in place so the next
      // interaction can retry the refresh.
      if (isRecoverableAuthError(err)) {
        void recoverDeadSession();
      }
      return null;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

/**
 * Test-only: reset the module's internal mutex and recovery guard so each
 * test starts from a clean state. Not for production use.
 */
export function _resetRefreshForTests(): void {
  inflight = null;
  recovering = false;
}
