import { useAuth } from "@/hooks/useAuth";
import { useAuthStage } from "@/hooks/queries/useAuthStage";
import { AppLayout } from "./AppLayout";
import { PublicLayout } from "./PublicLayout";

/**
 * Browse and search are public, but a signed-in user should stay inside the
 * app shell. Mid-auth-flow and mid-onboarding users keep the public header.
 */
export function AdaptiveLayout() {
  const { user, loading } = useAuth();
  const { midAuthFlow, stage } = useAuthStage();
  // An unknown stage counts as in-app: nearly every signed-in user is past the gate,
  // so the shell shows at once instead of swapping in after the stage loads.
  const inApp = !loading && Boolean(user) && !midAuthFlow && (!stage || stage === "active");
  return inApp ? <AppLayout /> : <PublicLayout />;
}
