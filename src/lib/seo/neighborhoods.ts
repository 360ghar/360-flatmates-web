/** Shared by the city and neighbourhood pages and the static route builder.
 * Each route feeds the HTML and sitemap from a single inventory.
 */

export interface Neighborhood {
  /** URL-safe slug, e.g. "koramangala". */
  slug: string;
  /** Display name, e.g. "Koramangala". */
  name: string;
  /** Short, factual descriptor used for meta copy / llms context. */
  blurb: string;
}

export interface CityNeighborhoods {
  /** Matches a slug in {@link SUPPORTED_CITIES}. */
  citySlug: string;
  neighborhoods: Neighborhood[];
}

/**
 * Neighborhoods grouped by city slug. Keys correspond to
 * `SUPPORTED_CITIES` slugs ("bangalore", "gurugram").
 */
export const CITY_NEIGHBORHOODS: readonly CityNeighborhoods[] = [
  {
    citySlug: "bangalore",
    neighborhoods: [
      {
        slug: "koramangala",
        name: "Koramangala",
        blurb: "Popular startup-and-cafés hub in south-east Bangalore. Ask which block the room is in. Test the walk to your office or college from that block and listen for noise from cafés during your usual study hours.",
      },
      {
        slug: "indiranagar",
        name: "Indiranagar",
        blurb: "Leafy, well-connected neighbourhood known for dining and nightlife. Walk from the building to Indiranagar metro. If the flat faces 100 Feet Road, visit in the evening and check how much street noise reaches the bedroom.",
      },
      {
        slug: "whitefield",
        name: "Whitefield",
        blurb: "Major IT corridor and residential area in east Bangalore. Write down your office gate and the station you would use. A room near a station may still involve a separate trip to an IT park entrance.",
      },
      {
        slug: "electronic-city",
        name: "Electronic City",
        blurb: "Large tech park cluster in south Bangalore. Confirm whether your office is in Phase I or Phase II. Compare the route to the campus gate and ask where shift transport picks up passengers.",
      },
      {
        slug: "hsr-layout",
        name: "HSR Layout",
        blurb: "Planned locality near Sarjapur popular with young professionals. Check the sector and the route to your Outer Ring Road stop. If both flatmates work remotely, check desk space and power backup for the router.",
      },
      {
        slug: "jayanagar",
        name: "Jayanagar",
        blurb: "Established residential and commercial area in south Bangalore. Compare the block with your usual market or metro stop. Ask whether the household shares a kitchen and how much storage each occupant gets.",
      },
      {
        slug: "btm-layout",
        name: "BTM Layout",
        blurb: "Affordable, student- and professional-friendly south Bangalore locality. Ask which stage the listing is in and try your route towards Silk Board or your college. Budget for the last bus or auto ride after evening classes.",
      },
      {
        slug: "marathahalli",
        name: "Marathahalli",
        blurb: "Well-connected eastern suburb near Outer Ring Road tech offices. Check which side of the bridge the building is on. Try the crossing towards your office and ask whether you can hear traffic from the bedroom.",
      },
      {
        slug: "bellandur",
        name: "Bellandur",
        blurb: "Outer Ring Road tech belt locality in south-east Bangalore. Use the actual gate of your Outer Ring Road office park as the destination. Ask how the household divides tanker and maintenance charges.",
      },
      {
        slug: "hebbal",
        name: "Hebbal",
        blurb: "Northern Bangalore locality near Manyata Tech Park and the lake. Check how you will cross the junction on the way to Manyata or the airport bus stop. Compare the return journey at the end of your shift.",
      },
    ],
  },
  {
    citySlug: "gurugram",
    neighborhoods: [
      {
        slug: "dlf-phase-1-5",
        name: "DLF Phase 1-5",
        blurb: "Premium residential and commercial sectors in central Gurugram. Ask for the exact DLF phase and block. Compare a Phase III room for Cyber City with a Phase V room for Golf Course Road using your office gate as the endpoint.",
      },
      {
        slug: "golf-course-road",
        name: "Golf Course Road",
        blurb: "Premium residential and corporate stretch in Gurugram. Identify the nearest Rapid Metro station and walk to the correct entrance. Check whether society maintenance and parking are included in rent.",
      },
      {
        slug: "sector-29",
        name: "Sector 29",
        blurb: "Hub for dining, breweries, and offices in Gurugram. Visit after dinner to assess noise from nearby venues. Check the walk towards the metro and whether visitors need to register at the gate.",
      },
      {
        slug: "mg-road",
        name: "MG Road",
        blurb: "Central commercial and residential corridor in Gurugram. Check the station exit on your side of MG Road and test the evening walk. Ask whether late shifts require advance notice at the building gate.",
      },
      {
        slug: "sohna-road",
        name: "Sohna Road",
        blurb: "Growing residential and commercial corridor in south Gurugram. Use the nearest major junction to compare rooms along the corridor. Add the cost of the daily connection to your office shuttle or metro to each quote.",
      },
      {
        slug: "cyber-city",
        name: "Cyber City",
        blurb: "Premier corporate park and surrounding residential cluster. Identify the building and entrance where your team works. Compare walking from DLF Phase III with using Rapid Metro and check access after late shifts.",
      },
    ],
  },
] as const;

/** All neighborhoods for a given city slug (empty if the city is unsupported). */
export function getNeighborhoodsForCity(citySlug: string): readonly Neighborhood[] {
  return CITY_NEIGHBORHOODS.find((c) => c.citySlug === citySlug)?.neighborhoods ?? [];
}
