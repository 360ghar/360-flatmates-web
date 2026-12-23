import { recordSession } from "../customerTouch";
import { apiClient } from "@/lib/api";
import type { AuthMethod } from "@/lib/lastAuthMethod";
import type { Schemas } from "./schema";

/**
 * Auth state-machine + bookkeeping endpoints (frozen backend contract).
 *
 * - `POST /api/v1/auth/identifier-status` (PUBLIC): drives the login
 *   verified-vs-unverified branch.
 * - `POST /api/v1/auth/last-method` (AUTH): records the method used on each
 *   successful auth so other surfaces can read `last_auth_method`.
 *
 * Reference implementation — ported to the other web apps next to their auth
 * service.
 */

export type IdentifierChannel = Schemas["IdentifierStatusResponse"]["channel"];
export type IdentifierNextStep = Schemas["IdentifierStatusResponse"]["next_step"];

/**
 * Heuristically classify a raw identifier as an email or a phone number.
 * A value containing `@` (or any non-digit other than leading `+`/spaces) is
 * treated as email; otherwise it is treated as phone. Used to render the right
 * input affordances and to optimistically pick OTP/password channels.
 */
export function detectIdentifierChannel(identifier: string): IdentifierChannel {
  const value = identifier.trim();
  if (value.includes("@")) return "email";
  // If it's all digits / phone punctuation, it's a phone; otherwise email.
  return /^[+\d][\d\s()-]*$/.test(value) ? "phone" : "email";
}

/** `next_step` is `password` iff the account exists, is verified and has a password, else `otp`. */
export type IdentifierStatus = Schemas["IdentifierStatusResponse"];

/**
 * Ask the backend how to proceed for a given identifier (email or phone).
 * Public + rate-limited + neutral response shape (no user enumeration leak).
 */
export function checkIdentifierStatus(
  identifier: string,
  signal?: AbortSignal
): Promise<IdentifierStatus> {
  return apiClient.request<IdentifierStatus, Schemas["IdentifierStatusRequest"]>({
    method: "POST",
    path: "/auth/identifier-status",
    body: { identifier },
    auth: false,
    signal,
  });
}

/**
 * Record the last successful auth method for the signed-in user.
 * Returns 204 on success; failures are non-fatal to the auth flow, so callers
 * should treat this as best-effort (see `reportLastMethod`).
 */
export function postLastMethod(method: AuthMethod): Promise<void> {
  return apiClient.request<void, Schemas["LastMethodRequest"]>({
    method: "POST",
    path: "/auth/last-method",
    body: { method },
    auth: true,
  });
}

/**
 * Best-effort wrapper around {@link postLastMethod}: never throws, so a failing
 * bookkeeping call cannot break an otherwise-successful sign-in.
 */
export async function reportLastMethod(method: AuthMethod): Promise<void> {
  try {
    await postLastMethod(method);
  } catch {
    /* best-effort — auth already succeeded */
  }
}

// ── Auth gate-state (centralized gate model) ─────────────────────────────────
// The gate model: IDENTIFIER_VERIFICATION -> PASSWORD_SETUP -> PROFILE_COMPLETION
// -> APP_ONBOARDING -> ACTIVE.  Computed on the backend; the client reads it
// from GET /users/me/auth-state and routes accordingly.

import type { AuthStage } from "./core.types";

export type { AuthStage };

export type AuthStateResponse = Schemas["AuthGateState"];

/**
 * Fetch the current auth gate stage from the backend.
 * Requires an authenticated session (the access token is attached by the apiClient).
 *
 * @param app the app slug whose onboarding to check (defaults to "flatmates").
 */
export async function getAuthState(
  app: Schemas["AppKey"] = "flatmates",
  signal?: AbortSignal
): Promise<AuthStateResponse> {
  const state = await apiClient.request<AuthStateResponse>({
    method: "GET",
    path: "/users/me/auth-state",
    query: { app },
    auth: true,
    signal,
  });

  return state;
}

export function reportSession(account: string, token: string) {
  // Pin the initiating bearer. A telemetry rejection must never refresh or end a session.
  void recordSession(account, tags => apiClient.request({
    method: "POST", path: "/customers/events", auth: false,
    headers: { Authorization: "Bearer " + token },
    body: { ...tags, kind: "Session", platform: "web", product: "Flatmates" },
  }));
}
