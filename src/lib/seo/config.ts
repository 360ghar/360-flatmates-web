export const SITE_URL = "https://flatmates.360ghar.com";
/** The home page URL. It ends with "/", like the sitemap entry. */
export const HOME_URL = `${SITE_URL}/`;
export const SITE_NAME = "360 Flatmates";
export const SITE_TAGLINE = "Find Your Flatmate, Find Your Vibe";
export const DEFAULT_DESCRIPTION =
  "Find compatible flatmates and rooms in Bengaluru and Gurugram. Compatibility scores, society vibe tags, and visit scheduling built in.";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.webp`;
export const TWITTER_HANDLE = "@360ghar";
export const SUPPORT_EMAIL = "hello@360ghar.com";
export const APP_STORE_URL = "https://apps.apple.com/in/app/360-flatmates/id6771899300";
export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.the360ghar.flatmates360";

export const SUPPORTED_CITIES = [
  { slug: "bangalore", name: "Bangalore", state: "Karnataka" },
  { slug: "gurugram", name: "Gurugram", state: "Haryana" },
] as const;

export const CITY_LEAD: Record<string, string> = {
  bangalore: "In Bengaluru (Bangalore), start with your regular destination. Compare Whitefield for offices in the east, Electronic City for the south and Hebbal for trips towards Manyata. Test a weekday commute from the building entrance.",
  gurugram: "In Gurugram (Gurgaon), compare the DLF phases for Cyber City, MG Road for metro access and Sohna Road for offices further south. Check the walk from your gate, especially after an evening shift."
};

export function placeMetadata(city: string, area?: string) {
  const location = area ? area + ", " + city : city;
  return {
    title: "Find Flatmates & Rooms in " + location,
    description: "Find rooms and compatible flatmates in " + location +
      ". Compare commutes, check availability and plan a visit before moving in."
  };
}
