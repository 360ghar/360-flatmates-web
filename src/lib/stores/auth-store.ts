import { createStore } from "zustand/vanilla";
import type { Session, User } from "@supabase/supabase-js";

export interface AuthStoreState {
  /** Supabase user object (null when signed out or still loading) */
  user: User | null;
  /** Supabase session object (null when signed out or still loading) */
  session: Session | null;
  /** True while the initial getSession() call is in progress */
  loading: boolean;

  /**
   * True while a multi-step auth flow is between OTP verification and its
   * final step (mandatory set-password on login, new-password on reset).
   * The OTP verify creates a Supabase session, so without this hold
   * AuthRedirectGuard would bounce the user to /home before the flow ends.
   */
  midAuthFlow: boolean;

  /* ── Actions ── */
  setSession: (session: Session | null) => void;
  setLoading: (loading: boolean) => void;
  setMidAuthFlow: (midAuthFlow: boolean) => void;
}

export const authStore = createStore<AuthStoreState>()((set) => ({
  user: null,
  session: null,
  loading: true,

  midAuthFlow: false,

  setSession: (session) =>
    set(
      session
        ? { session, user: session.user }
        : { session: null, user: null, midAuthFlow: false }
    ),

  setLoading: (loading) => set((s) => (s.loading === loading ? s : { loading })),

  setMidAuthFlow: (midAuthFlow) =>
    set((s) => (s.midAuthFlow === midAuthFlow ? s : { midAuthFlow })),
}));
