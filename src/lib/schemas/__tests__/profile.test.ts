import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import { flatmatesBootstrapSchema, flatmatesRealtimeConfigSchema, flatmatesRealtimeEventSchema } from "../profile";

describe("flatmates realtime config schema", () => {
  it("accepts the Supabase Broadcast channel config", () => {
    const config = flatmatesRealtimeConfigSchema.parse({
      provider: "supabase",
      channel: "private-flatmates-user-1",
      private: true,
      events: ["new_message", "conversation_updated", "new_notification"]
    });

    expect(config).toEqual({
      provider: "supabase",
      channel: "private-flatmates-user-1",
      private: true,
      events: ["new_message", "conversation_updated", "new_notification"]
    });
  });

  it("requires the complete backend transport metadata", () => {
    expect(() =>
      flatmatesRealtimeConfigSchema.parse({
        channel: "private-flatmates-user-1",
        events: ["new_match"]
      })
    ).toThrow();
  });

  // One unknown name used to fail the whole bootstrap answer, and with it the app.
  it("drops event names it does not know and keeps the rest", async () => {
    const known: string[] = flatmatesRealtimeEventSchema.options;
    await fc.assert(
      fc.property(fc.array(fc.oneof(fc.constantFrom(...known, "message"), fc.string())), (events) => {
        const config = flatmatesRealtimeConfigSchema.parse({
          provider: "supabase",
          channel: "private-flatmates-user-1",
          private: true,
          events
        });
        expect(config.events).toEqual(events.filter((event) => known.includes(event)));
      })
    );
  });

  it("requires bootstrap realtime config from the backend", () => {
    expect(() =>
      flatmatesBootstrapSchema.parse({
        profile: {
          id: 1,
          full_name: "Priya Shah",
          mode: "seeker",
          onboarding_completed: true
        },
        catalogs: [],
        active_listing_count: 0,
        conversation_count: 0,
        unread_message_count: 0
      })
    ).toThrow();
  });
});
