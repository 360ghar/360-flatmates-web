import { useEffect, useRef, useState } from "react";
import { Navigate, Outlet, useLocation, useNavigate, useSearchParams } from "react-router";
import { useAuth } from "@/hooks/useAuth";
import { useAuthStage } from "@/hooks/queries/useAuthStage";
import { userMessage } from "@/lib/api/errors";
import { PageSpinner } from "@/components/ui/Spinner";
import { Button } from "@/components/ui/Button";
import { resolveRedirect } from "@/lib/redirect";
import { uiStore } from "@/lib/stores/ui-store";

// /signup intentionally omitted: it's a <Navigate to="/login">, never guarded
// content — a signed-in user is bounced to /home via the /login entry anyway.
const AUTH_ROUTES = new Set(["/login", "/forgot-password"]);

/** Routes that are part of the gate flow (not bounced by the auth-state guard). */
const GATE_ROUTES = new Set([
  "/profile/edit",
  "/complete-profile",
  "/onboarding",
  "/add-phone",
]);

export function AuthGuard() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageSpinner />;
  }

  if (!user) {
    const redirectTo = `/login?redirect=${encodeURIComponent(location.pathname + location.search)}`;
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
}

/** Redirects home and shows one "access denied" toast (side effect in an effect, not render). */
function AccessDeniedRedirect() {
  const toasted = useRef(false);
  useEffect(() => {
    if (toasted.current) return;
    toasted.current = true;
    uiStore.getState().pushToast({
      type: "warning",
      title: "Access denied",
      description: "You don't have permission to access that page.",
    });
  }, []);
  return <Navigate to="/home" replace />;
}

export function AdminGuard() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageSpinner />;
  }

  if (!user) {
    const redirectTo = `/login?redirect=${encodeURIComponent(location.pathname + location.search)}`;
    return <Navigate to={redirectTo} replace />;
  }

  if (user.app_metadata?.role !== "admin") {
    return <AccessDeniedRedirect />;
  }

  return <Outlet />;
}

export function AuthRedirectGuard() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  // OTP verification signs the user in mid-flow (before the mandatory
  // set-password / new-password step). Hold the redirect until the flow ends.
  const { midAuthFlow, stage, error, retry } = useAuthStage();

  if (loading) {
    return <PageSpinner />;
  }

  if (user && !midAuthFlow && AUTH_ROUTES.has(location.pathname)) {
    if (error) {
      return <AuthGateError error={error} onRetry={retry} />;
    }
    if (!stage) {
      return <PageSpinner />;
    }
    if (stage === "password_setup" && location.pathname === "/login") {
      return <Outlet />;
    }
    const target = resolveRedirect(searchParams.get("redirect"));
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}

/**
 * Gate-state guard: enforces the PROFILE_COMPLETION and APP_ONBOARDING gates.
 *
 * After a user is authenticated, this guard reads the backend-computed auth
 * stage (`GET /users/me/auth-state`, cached by `useAuthStage`) and redirects to
 * the appropriate gate screen if the stage is not yet `active`.
 */
export function GateGuard() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const { midAuthFlow, stage, error, retry } = useAuthStage();

  if (loading) {
    return <PageSpinner />;
  }

  // No gate enforcement for unauthenticated users or during mid-auth flows
  // (OTP / set-password / password-reset steps create a session before the
  // flow is complete).
  if (!user || midAuthFlow) {
    return <Outlet />;
  }

  if (error) {
    return <AuthGateError error={error} onRetry={retry} />;
  }

  if (!stage) {
    return <PageSpinner />;
  }

  if (stage === "password_setup") {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?flow=set-password&redirect=${redirect}`} replace />;
  }

  // Don't redirect if already on a gate route.
  // Prefix-match /onboarding so /onboarding/:step is also treated as a gate route.
  if (
    GATE_ROUTES.has(location.pathname) ||
    location.pathname.startsWith("/onboarding/")
  ) {
    return <Outlet />;
  }

  if (stage === "profile_completion") {
    return <Navigate to="/profile/edit" replace />;
  }

  if (stage === "app_onboarding") {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}

function AuthGateError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      navigate("/login");
    } catch {
      uiStore.getState().pushToast({
        type: "error",
        title: "Sign out failed",
        description: "Please try again.",
      });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <main id="main" className="flex min-h-screen items-center justify-center bg-paper px-5 text-ink">
      <section className="w-full max-w-md rounded-cut-md border border-line bg-surface p-6 text-center shadow-sm">
        <h1 className="text-h2">Could not verify your account</h1>
        <p className="mt-2 text-body-md text-ink-2">
          {userMessage(error, "Could not verify your account status.")}
        </p>
        <Button className="mt-5" fullWidth onClick={onRetry}>
          Try again
        </Button>
        <Button
          className="mt-2"
          fullWidth
          variant="secondary"
          onClick={handleSignOut}
          loading={signingOut}
          disabled={signingOut}
        >
          Sign out
        </Button>
      </section>
    </main>
  );
}
