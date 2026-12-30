import { Link } from "react-router";
import { SeoHelmet, SITE_URL } from "@/lib/seo";
import { LoginSocialButtons } from "@/features/auth/components/LoginSocialButtons";
import { LoginIdentifierField } from "@/features/auth/components/LoginIdentifierField";
import { LoginPasswordStep } from "@/features/auth/components/LoginPasswordStep";
import { OtpStep } from "@/features/auth/components/OtpStep";
import { SetPasswordStep } from "@/features/auth/components/SetPasswordStep";
import { maskIdentifier } from "@/lib/lastAuthMethod";
import { useLoginPageForm } from "@/features/auth/hooks/useLoginPageForm";

export function LoginPage() {
  const {
    loginForm,
    dispatchLoginForm,
    error,
    setError,
    submitting,
    resending,
    resendTimer,
    redirectTo,
    channel,
    lastMethod,
    resolvedIdentifier,
    setOtp,
    handleContinue,
    handleResendOtp,
    handlePasswordLogin,
    handleVerifyOtp,
    handleSetPassword,
    goBackToIdentifier,
    handleUseDifferentIdentifier,
    handleIdentifierChange,
  } = useLoginPageForm();

  return (
    <>
      <SeoHelmet title="Sign In or Sign Up" description="Sign in to your 360 Flatmates account (or create one) to access compatible flatmate matches, room listings, and in-app chat." canonicalUrl={`${SITE_URL}/login`} noindex />
      <h1 className="text-display text-ink">Sign in or sign up</h1>
      <p className="mt-2 text-body-md text-ink-2">
        Enter your email or phone to find your vibe match. We&apos;ll create an account if you&apos;re new.
      </p>

      {lastMethod && loginForm.step === "identifier" && (
        <p className="mt-3 text-caption text-ink-3" data-testid="last-method-hint">
          Last time you used{" "}
          <span className="font-semibold text-accent">{describeMethod(lastMethod.method)}</span>
          {lastMethod.identifierHint ? ` (${lastMethod.identifierHint})` : ""}.
        </p>
      )}

      {error && (
        <div className="mt-4 rounded-cut-md bg-error-soft p-3 text-caption text-error" role="alert">
          {error}
        </div>
      )}

      <LoginSocialButtons
        redirectTo={redirectTo}
        highlightedMethod={lastMethod?.method}
        onError={setError}
      />

      {/* Step 1 — identifier */}
      <LoginIdentifierField
        step={loginForm.step}
        identifier={loginForm.identifier}
        channel={channel}
        submitting={submitting}
        onIdentifierChange={handleIdentifierChange}
        onSubmit={handleContinue}
      />

      {/* Step 2a — password */}
      {loginForm.step === "password" && (
        <LoginPasswordStep
          password={loginForm.password}
          submitting={submitting}
          onPasswordChange={(value) => dispatchLoginForm({ type: "setPassword", value })}
          onBack={goBackToIdentifier}
          onSubmit={handlePasswordLogin}
        />
      )}

      {/* Step 2b — OTP verification */}
      {loginForm.step === "otp" && (
        <OtpStep
          label="Verification code"
          submitLabel={loginForm.mustSetPassword ? "Verify & continue" : "Verify"}
          otp={loginForm.otp}
          identifier={resolvedIdentifier}
          submitting={submitting}
          resendTimer={resendTimer}
          resending={resending}
          onOtpChange={setOtp}
          onBack={goBackToIdentifier}
          onSubmit={handleVerifyOtp}
          onResend={handleResendOtp}
        />
      )}

      {/* Step 2c — mandatory set-password. The session already exists
          (OTP verified or backend-gated), so login completes only once a
          valid password is set. */}
      {loginForm.step === "set-password" && (
        <>
          <p className="mt-2 text-body-md text-ink-2">
            Set a password to secure your account and finish signing in.
          </p>
          {resolvedIdentifier ? (
            <p className="mt-1 text-caption text-ink-3">
              For <span className="font-semibold text-ink-2">{maskIdentifier(resolvedIdentifier)}</span>
            </p>
          ) : null}
          <SetPasswordStep
            passwordLabel="Create password"
            submitLabel="Set password & continue"
            password={loginForm.password}
            confirmPassword={loginForm.confirmPassword}
            submitting={submitting}
            onPasswordChange={(value) => dispatchLoginForm({ type: "setPassword", value })}
            onConfirmPasswordChange={(value) => dispatchLoginForm({ type: "setConfirmPassword", value })}
            onSubmit={handleSetPassword}
          />
          <button
            type="button"
            onClick={handleUseDifferentIdentifier}
            className="mt-3 block w-full rounded-cut-md py-2 text-center text-caption text-ink-3 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
            disabled={submitting}
            aria-label="Use a different identifier"
          >
            Use a different identifier
          </button>
        </>
      )}

      <p className="mt-6 text-center text-caption text-ink-3">
        By continuing, you agree to our{" "}
        <Link to="/terms" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
          Privacy Policy
        </Link>
        .
      </p>
    </>
  );
}

function describeMethod(method: string): string {
  switch (method) {
    case "google":
      return "Google";
    case "apple":
      return "Apple";
    case "email_password":
      return "email & password";
    case "phone_password":
      return "phone & password";
    case "phone_otp":
      return "a phone code";
    case "email_otp":
      return "an email code";
    default:
      return method;
  }
}
