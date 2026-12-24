import { useState, useCallback, useEffect } from "react";
import { Link, useNavigate } from "react-router";
import { SeoHelmet, SITE_URL } from "@/lib/seo";

import { useAuth } from "@/hooks/useAuth";
import { useResendTimer } from "@/features/auth/hooks/useResendTimer";
import { useWebOtp } from "@/features/auth/hooks/useWebOtp";
import { StepProgress } from "@/components/ui/StepProgress";
import { PASSWORD_REGEX } from "@/lib/schemas/common";
import { authStore } from "@/lib/stores/auth-store";
import { uiStore } from "@/lib/stores/ui-store";
import { identifierError, resolveIdentifier } from "@/features/auth/lib/identifier";
import { PASSWORD_POLICY_ERROR_TEXT } from "@/features/auth/lib/password-policy";
import { checkIdentifierStatus } from "@/lib/api/auth";
import { toAppError } from "@/lib/api/errors";
import {
  mapSupabaseAuthError,
  NO_ACCOUNT_FOUND_MESSAGE,
  IDENTIFIER_STATUS_UNAVAILABLE_MESSAGE,
} from "@/lib/authErrors";
import { ForgotPasswordRequestStep } from "@/features/auth/components/ForgotPasswordRequestStep";
import { OtpStep } from "@/features/auth/components/OtpStep";
import { SetPasswordStep } from "@/features/auth/components/SetPasswordStep";

/**
 * Password reset — 6-digit OTP for BOTH channels (decision 1).
 *
 *   request (phone or email) → verify OTP → new-password
 *
 * Phone: `signInWithPhone` → `verifyOtp({ type: 'sms' })`.
 * Email: `signInWithEmailOtp` → `verifyOtp({ type: 'email' })`.
 * Both then call `updateUser({ password })`. The OTP send uses
 * `shouldCreateUser: false` so reset never silently creates an account.
 *
 * The OTP verify already proved identity and created a session, so a
 * successful reset keeps the user signed in and continues into the app —
 * no second login with the new password.
 *
 * Reference app — no magic-link / `resetPasswordForEmail`; both channels are
 * unified through the same verify + set-password steps.
 */
type ResetStep = "request" | "verify" | "new-password";

const STEP_LABELS = ["Enter identifier", "Enter OTP", "New password"];

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const {
    signInWithPhone,
    signInWithEmailOtp,
    verifyOtp,
    verifyEmailOtp,
    updateUser,
    recordAuthSuccess,
  } = useAuth();

  const [step, setStep] = useState<ResetStep>("request");
  /** Raw value from the single identifier field (email or phone). */
  const [input, setInput] = useState("");
  /** The exact identifier (E.164 phone or trimmed email) the OTP was sent to. */
  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const resendTimer = useResendTimer(30);

  // Channel is derived from the single identifier field.
  const { channel, value: target } = resolveIdentifier(input);

  // SMS OTP autofill (Android Chrome) — only on the verify step for phone.
  useWebOtp(step === "verify" && channel === "phone", setOtp);

  // The OTP verify signs the user in before the new password is set. Hold
  // AuthRedirectGuard so it cannot bounce the user to /home mid-flow.
  useEffect(() => {
    authStore.getState().setMidAuthFlow(step === "verify" || step === "new-password");
    return () => authStore.getState().setMidAuthFlow(false);
  }, [step]);

  const currentStepIndex = step === "request" ? 0 : step === "verify" ? 1 : 2;

  /** Send the reset OTP for an already-resolved identifier. Never creates an account. */
  const sendResetOtp = useCallback(
    async (to: string) => {
      if (channel === "phone") {
        await signInWithPhone(to, false);
      } else {
        await signInWithEmailOtp(to, false);
      }
    },
    [channel, signInWithPhone, signInWithEmailOtp]
  );

  const handleRequest = useCallback(async () => {
    const formatError = identifierError(input);
    setError(formatError);
    if (formatError) return;
    setSubmitting(true);
    try {
      let status;
      try {
        status = await checkIdentifierStatus(target);
      } catch (err: unknown) {
        // The status endpoint being down gets its own copy; a 4xx keeps its message.
        const unreachable = ["network", "timeout", "server"].includes(toAppError(err).type);
        setError(
          unreachable ? IDENTIFIER_STATUS_UNAVAILABLE_MESSAGE : mapSupabaseAuthError(err, "forgot_password")
        );
        return;
      }
      if (!status.exists) {
        setError(NO_ACCOUNT_FOUND_MESSAGE);
        return;
      }
      await sendResetOtp(target);
      setIdentifier(target);
      setStep("verify");
      resendTimer.start();
    } catch (err: unknown) {
      setError(mapSupabaseAuthError(err, "forgot_password"));
    } finally {
      setSubmitting(false);
    }
  }, [input, target, sendResetOtp, resendTimer]);

  const handleResendOtp = useCallback(async () => {
    setError(null);
    setResending(true);
    try {
      await sendResetOtp(identifier);
      resendTimer.start();
    } catch (err: unknown) {
      setError(mapSupabaseAuthError(err, "forgot_password"));
    } finally {
      setResending(false);
    }
  }, [sendResetOtp, identifier, resendTimer]);

  const handleVerifyOtp = useCallback(async () => {
    setError(null);
    setSubmitting(true);
    try {
      if (channel === "phone") {
        await verifyOtp(identifier, otp);
      } else {
        await verifyEmailOtp(identifier, otp);
      }
      setStep("new-password");
    } catch (err: unknown) {
      setError(mapSupabaseAuthError(err, "otp"));
    } finally {
      setSubmitting(false);
    }
  }, [channel, verifyOtp, verifyEmailOtp, identifier, otp]);

  const handleResetPassword = useCallback(async () => {
    setError(null);

    if (!PASSWORD_REGEX.test(newPassword)) {
      setError(PASSWORD_POLICY_ERROR_TEXT);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);

    // Core operation — must succeed. The OTP verify already created a session,
    // so on success the user stays signed in with the new password.
    try {
      await updateUser(newPassword);
    } catch (err: unknown) {
      setError(mapSupabaseAuthError(err, "forgot_password"));
      setSubmitting(false);
      return;
    }

    // Recording the auth method is best-effort: by now the password is reset
    // and the session is live, so a backend hiccup here must not strand the
    // user with a misleading "failed to reset" error.
    try {
      await recordAuthSuccess(
        channel === "phone" ? "phone_password" : "email_password",
        identifier
      );
    } catch {
      // Non-fatal — proceed into the app with the live session.
    }

    uiStore.getState().pushToast({
      type: "success",
      title: "Password updated",
      description: "You're signed in with your new password."
    });
    navigate("/home", { replace: true });
    setSubmitting(false);
  }, [updateUser, recordAuthSuccess, channel, identifier, newPassword, confirmPassword, navigate]);

  return (
    <>
      <SeoHelmet title="Reset Password" description="Reset your 360 Flatmates account password via a 6-digit OTP." canonicalUrl={`${SITE_URL}/forgot-password`} noindex />
      <h1 className="text-display text-ink">Reset password</h1>
      <p className="mt-2 text-body-md text-ink-2">
        Verify your credentials to secure your account access.
      </p>

      <StepProgress
        totalSteps={3}
        currentStep={currentStepIndex}
        variant="linear"
        labels={STEP_LABELS}
        className="mt-5"
      />

      {error && (
        <div className="mt-4 rounded-cut-md bg-error-soft p-3 text-caption text-error" role="alert">
          {error}
        </div>
      )}

      {/* Step 1 — request: single identifier field (email or phone, auto-detected) */}
      {step === "request" && (
        <ForgotPasswordRequestStep
          channel={channel}
          input={input}
          onInputChange={setInput}
          submitting={submitting}
          onSubmit={handleRequest}
        />
      )}

      {/* Step 2 — verify OTP (both channels) */}
      {step === "verify" && (
        <OtpStep
          label="OTP"
          submitLabel="Verify"
          identifier={identifier}
          otp={otp}
          onOtpChange={setOtp}
          submitting={submitting}
          resending={resending}
          resendTimer={resendTimer}
          onResend={handleResendOtp}
          onBack={() => {
            setStep("request");
            setOtp("");
            setError(null);
          }}
          onSubmit={handleVerifyOtp}
        />
      )}

      {/* Step 3 — set new password (both channels) */}
      {step === "new-password" && (
        <SetPasswordStep
          passwordLabel="New password"
          submitLabel="Reset Password"
          password={newPassword}
          onPasswordChange={setNewPassword}
          confirmPassword={confirmPassword}
          onConfirmPasswordChange={setConfirmPassword}
          submitting={submitting}
          onSubmit={handleResetPassword}
        />
      )}

      <Link
        to="/login"
        className="mt-4 inline-flex text-label-md text-accent hover:underline"
      >
        Back to Login
      </Link>
    </>
  );
}
