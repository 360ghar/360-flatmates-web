import { expect, it, vi } from "vitest";

vi.stubEnv("VITE_API_BASE_URL", "https://api.example.com/api/v1");
vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "test-publishable-key");

import { getSupabaseBrowserClient } from "../client";
import { getRealtimeClient } from "../realtime";

// Both clients are built without `createClient` of supabase-js. These are the
// address, key and flow that it gave them.
it("signs in against the auth service of the project, with its key and PKCE", async () => {
  const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({}));

  await getSupabaseBrowserClient().auth.signInWithOtp({ email: "a@example.com" });

  const [url, init] = fetch.mock.calls[0]!;
  expect(url).toBe("https://example.supabase.co/auth/v1/otp");
  expect(init!.headers).toMatchObject({ Authorization: "Bearer test-publishable-key", apikey: "test-publishable-key" });
  expect(JSON.parse(String(init!.body))).toMatchObject({ code_challenge_method: "s256" });
  fetch.mockRestore();
});

it("opens the realtime socket of the project, once", () => {
  const client = getRealtimeClient();

  const url = new URL(client.endpointURL());
  expect(url.origin + url.pathname).toBe("wss://example.supabase.co/realtime/v1/websocket");
  expect(url.searchParams.get("apikey")).toBe("test-publishable-key");
  expect(getRealtimeClient()).toBe(client);
});
