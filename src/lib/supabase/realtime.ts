import { RealtimeClient } from "@supabase/realtime-js";
import { getEnv } from "@/lib/env";

let realtimeClient: RealtimeClient | undefined;

/** One socket for the whole app. The caller sets the session token with `setAuth`. */
export function getRealtimeClient(): RealtimeClient {
  if (!realtimeClient) {
    const env = getEnv();
    const url = new URL("realtime/v1", env.VITE_SUPABASE_URL.replace(/\/?$/, "/"));
    url.protocol = url.protocol.replace("http", "ws");
    realtimeClient = new RealtimeClient(url.href, { params: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY } });
  }
  return realtimeClient;
}
