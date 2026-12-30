import * as fc from "fast-check";
import { expect, it } from "vitest";
import { AuthMessageError, mapSupabaseAuthError, type AuthErrorContext } from "@/lib/authErrors";

const contexts: AuthErrorContext[] = ["login", "otp", "forgot_password"];

/** Codes of `ErrorCode` in @supabase/auth-js that the auth pages can meet. */
const codes = [
  "invalid_credentials", "user_not_found", "email_exists", "user_already_exists", "phone_exists",
  "email_not_confirmed", "phone_not_confirmed", "over_email_send_rate_limit", "over_request_rate_limit",
  "over_sms_send_rate_limit", "sms_send_failed", "otp_expired", "otp_disabled", "weak_password",
  "validation_failed", "bad_jwt", "email_address_not_authorized", "same_password", "signup_disabled",
  "email_provider_disabled", "phone_provider_disabled"
];
const fallback = mapSupabaseAuthError(undefined);

it("has its own sentence for every code it knows", () => {
  for (const code of codes) {
    for (const context of contexts) expect(mapSupabaseAuthError({ code, message: "raw" }, context)).not.toBe(fallback);
  }
});

// Status 422 has no sentence of its own, and "try again" can never work here.
it("says that a new password must differ from the current one", () => {
  const error = { code: "same_password", status: 422, message: "New password should be different from the old password." };
  for (const context of contexts) expect(mapSupabaseAuthError(error, context)).toMatch(/different from your current/);
});

// Supabase sends otp_disabled when a code is asked for an account that does not exist.
it("does not call a code wrong when no code was sent", () => {
  const error = { code: "otp_disabled", status: 422, message: "Signups not allowed for otp" };
  for (const context of contexts) expect(mapSupabaseAuthError(error, context)).toMatch(/^No account found/);
});

it("never shows the text of the server or the browser", async () => {
  await fc.assert(
    fc.property(
      fc.record(
        {
          message: fc.string().map((text) => `raw ${text}`),
          code: fc.oneof(fc.constantFrom(...codes), fc.string()),
          status: fc.integer({ min: 0, max: 599 })
        },
        { requiredKeys: ["message"] }
      ),
      fc.constantFrom(...contexts),
      (error, context) => {
        expect(mapSupabaseAuthError(error, context)).not.toContain("raw");
      }
    )
  );
});

it("reads a request that never left the device as a network error", () => {
  for (const message of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource."]) {
    expect(mapSupabaseAuthError({ name: "AuthRetryableFetchError", status: 0, message })).toMatch(/^Network error/);
  }
});

it("keeps a sentence it already wrote", async () => {
  // useAuth maps the error, and some pages map what useAuth throws once more.
  await fc.assert(
    fc.property(
      fc.record({ code: fc.constantFrom(...codes, "other"), status: fc.integer({ min: 0, max: 599 }), message: fc.string() }),
      fc.constantFrom(...contexts),
      fc.constantFrom(...contexts),
      (error, first, second) => {
        const once = mapSupabaseAuthError(error, first);
        expect(mapSupabaseAuthError(new AuthMessageError(once), second)).toBe(once);
      }
    )
  );
});
