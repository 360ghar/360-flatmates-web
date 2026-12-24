import { z } from "zod";
import {
  ageBucketSchema,
  cleanlinessSchema,
  drinkingTypeSchema,
  flatmatesModeSchema,
  foodHabitsSchema,
  genderPreferenceSchema,
  guestsPolicySchema,
  jsonObjectSchema,
  moveInTimelineSchema,
  profileStatusSchema,
  sleepScheduleSchema,
  smokingTypeSchema,
  workStyleSchema
} from "./enums";
import { minMaxRefine, optionalUrlSchema } from "./common";
import { LINKEDIN_URL_MAX_LENGTH, NATIVE_PLACE_MAX_LENGTH } from "@/lib/data";

export const optionalLinkedinUrlSchema = z
  .url()
  .max(LINKEDIN_URL_MAX_LENGTH)
  .optional()
  .or(z.literal("").transform(() => undefined))
  .or(z.null().transform(() => undefined));

export const lifestyleSchema = z.object({
  sleep_schedule: sleepScheduleSchema,
  cleanliness: cleanlinessSchema,
  food_habits: foodHabitsSchema,
  smoking: smokingTypeSchema,
  drinking: drinkingTypeSchema,
  guests_policy: guestsPolicySchema,
  work_style: workStyleSchema
});

export const flatmatesProfileSchema = z.object({
  id: z.number().int().positive().catch(0),
  full_name: z.string().min(1).max(120).catch(""),
  email: z.email().optional().catch(undefined),
  phone: z.string().optional().catch(undefined),
  profile_image_url: optionalUrlSchema,
  // An unknown or missing mode reads as null: never a made-up real value.
  mode: flatmatesModeSchema.nullable().catch(null),
  profile_status: profileStatusSchema.optional().catch(undefined),
  onboarding_completed: z.boolean().catch(false),
  bio: z.string().max(500).optional().catch(undefined),
  age: z.number().int().min(18).max(100).optional().catch(undefined),
  profession: z.string().max(120).optional().catch(undefined),
  budget_min: z.number().min(0).optional().catch(undefined),
  budget_max: z.number().min(0).optional().catch(undefined),
  move_in_timeline: moveInTimelineSchema.optional().catch(undefined),
  city: z.string().min(1).optional().catch(undefined),
  locality: z.string().min(1).optional().catch(undefined),
  sleep_schedule: sleepScheduleSchema.optional().catch(undefined),
  cleanliness: cleanlinessSchema.optional().catch(undefined),
  food_habits: foodHabitsSchema.optional().catch(undefined),
  smoking: smokingTypeSchema.optional().catch(undefined),
  drinking: drinkingTypeSchema.optional().catch(undefined),
  native_place: z.string().max(NATIVE_PLACE_MAX_LENGTH).optional().catch(undefined),
  linkedin_url: optionalLinkedinUrlSchema.catch(undefined),
  age_bucket: ageBucketSchema.optional().catch(undefined),
  guests_policy: guestsPolicySchema.optional().catch(undefined),
  work_style: workStyleSchema.optional().catch(undefined),
  gender: z.string().optional().catch(undefined),
  gender_preference: genderPreferenceSchema.optional().catch(undefined),
  preferences: jsonObjectSchema.optional().catch(undefined),
  last_active_at: z.string().optional().catch(undefined)
});

const budgetRefine = minMaxRefine("budget_min", "budget_max", "Minimum budget cannot exceed maximum budget");

const _flatmatesProfileUpdateSchema = flatmatesProfileSchema
  .omit({
    id: true,
    email: true,
    phone: true,
    last_active_at: true
  })
  .partial()
  .refine(budgetRefine.check, budgetRefine.opts);

export type LifestyleInput = z.infer<typeof lifestyleSchema>;
export type FlatmatesProfileInput = z.infer<typeof flatmatesProfileSchema>;
/** The signed-in user's profile as the UI reads it: `GET /flatmates/profile` parsed by {@link flatmatesProfileSchema}. */
export type OwnProfile = FlatmatesProfileInput;
export type FlatmatesProfileUpdateInput = z.infer<
  typeof _flatmatesProfileUpdateSchema
>;

/** The broadcast events this app handles. `useFlatmatesRealtime` subscribes to these. */
export const flatmatesRealtimeEventSchema = z.enum([
  "new_match",
  "new_message",
  "conversation_updated",
  "visit_updated",
  "listing_status_changed",
  "new_notification"
]);

export const flatmatesRealtimeConfigSchema = z.object({
  provider: z.literal("supabase"),
  channel: z.string().min(1),
  private: z.boolean(),
  // The server can add an event before the app knows it. Drop that name; do not fail the whole bootstrap.
  events: z.array(z.string()).transform((events) =>
    events.flatMap((event) => flatmatesRealtimeEventSchema.safeParse(event).data ?? [])
  )
});

export const flatmatesBootstrapSchema = z.object({
  profile: flatmatesProfileSchema,
  catalogs: z.array(z.object({
    key: z.string(),
    version: z.number(),
    payload: jsonObjectSchema
  })),
  active_listing_count: z.number().int().min(0).catch(0),
  conversation_count: z.number().int().min(0).catch(0),
  unread_message_count: z.number().int().min(0).catch(0),
  realtime: flatmatesRealtimeConfigSchema
});

export type FlatmatesRealtimeEventInput = z.infer<
  typeof flatmatesRealtimeEventSchema
>;
export type FlatmatesRealtimeConfigInput = z.infer<
  typeof flatmatesRealtimeConfigSchema
>;
export type FlatmatesBootstrapInput = z.infer<typeof flatmatesBootstrapSchema>;
