import { HOME_URL, SITE_URL } from "../../../lib/seo/config";
import { buildBreadcrumbJsonLd, buildFaqPageSchema, ORG_ID } from "../../../lib/seo/schema";

/*
 * Data for the "best X" pages. The static HTML generator (scripts/lib/route-content.ts)
 * and the React route (src/features/places/pages/BestPage.tsx) both read this file.
 * Every product fact has a source URL on the product's own website and a checked-on date.
 */

export const CHECKED_ON = "2026-11-08";

export const PUBLISHER_LINE = "Published by 360Ghar. We make 360 Flatmates, which is on this list.";

export interface BestProduct {
  name: string;
  /** Plain facts only. Each fact must appear on a page listed in `sources`. */
  details: string;
  /** Product pages that support `details`, in the order the products are checked. */
  sources: string[];
  checkedOn: string;
}

export interface BestFaq {
  question: string;
  answer: string;
}

export interface BestPage {
  slug: string;
  /** Exact search term, in sentence case. Used in <title> and <h1>. */
  title: string;
  description: string;
  /** The direct answer, as two sentences. */
  answer: [string, string];
  /** The criteria a product must meet, each checked on its own website. */
  criteria: string[];
  /** How the criteria set the order of `products`. */
  rankRule: string;
  /** Rows in rank order. */
  products: BestProduct[];
  faqs: BestFaq[];
}

const FLATMATES_HOME = `${SITE_URL}/`;

const FLATMATE_PRODUCTS: BestProduct[] = [
  {
    name: "360 Flatmates",
    details:
      "A flatmate matching app and website. It ranks people on a compatibility score across seven lifestyle inputs. Searching and matching are free. It supports Bangalore and Gurugram. Availability varies.",
    sources: [FLATMATES_HOME, `${SITE_URL}/cities/bangalore`, `${SITE_URL}/cities/gurugram`],
    checkedOn: CHECKED_ON,
  },
  {
    name: "FlatMate.in",
    details:
      "A broker-free platform to find flats and flatmates. It lists flatmates in Bangalore and Gurgaon, among other cities.",
    sources: ["https://www.flatmate.in/flatmates-in-bangalore", "https://www.flatmate.in/flatmates-in-gurgaon"],
    checkedOn: CHECKED_ON,
  },
  {
    name: "NoBroker",
    details:
      "A property site with flatmate and roommate search pages. It has pages for flatmates and roommates in Bangalore and Gurgaon.",
    sources: [
      "https://www.nobroker.in/sitemap/flatmate/bangalore/rooms",
      "https://www.nobroker.in/sitemap/flatmate/gurgaon/rooms",
    ],
    checkedOn: CHECKED_ON,
  },
  {
    name: "Roomies",
    details:
      "A flatmate finder for listing and finding flatmates and rooms. Its top cities are Mumbai, Bengaluru, Chennai, Kolkata, Hyderabad and Jaipur. It says that listing, searching and messaging are free.",
    sources: ["https://www.roomies.co.in/"],
    checkedOn: CHECKED_ON,
  },
];

const FLATMATE_CRITERIA = [
  "The product lets a renter search for rooms or flatmates on its own website.",
  "The product says that searching or messaging is free for the renter, on its own website.",
  "The product has a flatmate or roommate search or matching feature on its own website.",
  "The product lists Bangalore and Gurugram (Gurgaon) on its own website.",
];

const FLATMATE_FAQS: BestFaq[] = [
  {
    question: "What is the best flatmate finder app in India?",
    answer:
      "This page does not name one best app. It ranks four products by the criteria on this page. 360 Flatmates meets all four criteria.",
  },
  {
    question: "Is 360 Flatmates free to use?",
    answer:
      "Searching and matching are free on 360 Flatmates, as stated on its home page on 2026-11-08. Check the current terms before you pay for any feature.",
  },
  {
    question: "Which cities does 360 Flatmates cover?",
    answer: "360 Flatmates lists rooms and flatmates in Bangalore and Gurugram.",
  },
  {
    question: "Do these apps charge brokerage?",
    answer:
      "Some products on this list say they are broker-free or free for renters. Read the current fee terms on each product's own website before you pay anything.",
  },
  {
    question: "How do I check a flatmate before I move in?",
    answer:
      "Meet the person before you agree to share a home. Visit the room in person and read the rental agreement before you pay a deposit.",
  },
  {
    question: "Why is the list in this order?",
    answer:
      "Each product is ranked by how many of the four criteria it meets on its own website. Products with the same count are listed in alphabetical order.",
  },
];

const ROOMMATE_CRITERIA = [
  "The product lets a renter search for rooms or roommates on its own website.",
  "The product says that searching or messaging is free for the renter, on its own website.",
  "The product has a roommate or flatmate search or matching feature on its own website.",
  "The product lists Bangalore and Gurugram (Gurgaon) on its own website.",
];

const ROOMMATE_FAQS: BestFaq[] = [
  {
    question: "What is the best roommate finder app in India?",
    answer:
      "This page does not name one best app. It ranks four products by the criteria on this page. 360 Flatmates meets all four criteria.",
  },
  {
    question: "Is 360 Flatmates free for roommates?",
    answer:
      "Searching and matching are free on 360 Flatmates, as stated on its home page on 2026-11-08. Check the current terms before you pay for any feature.",
  },
  {
    question: "Can I find a roommate in Bangalore and Gurugram?",
    answer:
      "360 Flatmates lists rooms and flatmates in both cities. The other products on this list cover Bangalore, and some cover Gurgaon (Gurugram).",
  },
  {
    question: "Do these apps charge brokerage?",
    answer:
      "Some products on this list say they are broker-free or free for renters. Read the current fee terms on each product's own website before you pay anything.",
  },
  {
    question: "How do I check a roommate before I move in?",
    answer:
      "Meet the person before you agree to share a home. Visit the room in person and read the rental agreement before you pay a deposit.",
  },
  {
    question: "Why is the list in this order?",
    answer:
      "Each product is ranked by how many of the four criteria it meets on its own website. Products with the same count are listed in alphabetical order.",
  },
];

const PG_PRODUCTS: BestProduct[] = [
  {
    name: "Stanza Living",
    details:
      "A managed PG operator. Compare room occupancy and meal plans across its Gurugram residences.",
    sources: ["https://www.stanzaliving.com/gurgaon"],
    checkedOn: CHECKED_ON,
  },
  {
    name: "Zolo",
    details:
      "A co-living operator. Check the room type and services included at the specific Gurgaon residence.",
    sources: ["https://zolostays.com/women-pgs-in-gurugram"],
    checkedOn: CHECKED_ON,
  },
  {
    name: "360 Flatmates",
    details:
      "A flatmate matching app and website. It supports Gurugram (Gurgaon). Check for open rooms before booking a visit.",
    sources: [`${SITE_URL}/cities/gurugram`, FLATMATES_HOME],
    checkedOn: CHECKED_ON,
  },
  {
    name: "FlatMate.in",
    details:
      "A platform to find flats, PGs and flatmates. It lists PG accommodation in Gurgaon, and each listing shows a rent.",
    sources: ["https://www.flatmate.in/pg-in-gurgaon"],
    checkedOn: CHECKED_ON,
  },
];

const PG_CRITERIA = [
  "The product lists PG or room accommodation in Gurgaon (Gurugram) on its own website.",
  "The product states a monthly rent on its own website.",
  "The product lets a renter schedule a visit or book on its own website.",
  "The product states a minimum stay or stay packages on its own website.",
];

const PG_FAQS: BestFaq[] = [
  {
    question: "Which PG finder apps list Gurgaon accommodation?",
    answer:
      "Stanza Living and Zolo publish PG options. FlatMate.in also has a PG search. Use 360 Flatmates to compare shared flats when rooms are available.",
  },
  {
    question: "Do Stanza Living and Zolo list other people's rooms?",
    answer:
      "No. Stanza Living and Zolo describe their properties as managed or co-living places. They take bookings on their own websites.",
  },
  {
    question: "How much rent do the listed PGs cost?",
    answer:
      "Use the linked property pages to compare current per-bed prices. Confirm the monthly total including electricity, meals and housekeeping for the same occupancy.",
  },
  {
    question: "Do the rents include food?",
    answer:
      "Check the current residence and meal plan. Ask about weekend meals, timings and any separate kitchen charges.",
  },
  {
    question: "What is the minimum stay?",
    answer:
      "Ask the operator for the shortest stay, notice period and early exit charges before selecting a package.",
  },
  {
    question: "Are women-only PGs available?",
    answer:
      "Check the current occupancy rules with the residence. Confirm whether the restriction covers the building, a floor or just the room.",
  },
];

export const BEST_PAGES: BestPage[] = [
  {
    slug: "best-flatmate-finder-apps-india",
    title: "Best flatmate finder apps India",
    description:
      "Compare flatmate finder apps in India: 360 Flatmates, FlatMate.in, NoBroker and Roomies. Each product is checked on its own website.",
    answer: [
      "For flatmate search in India, compare four products: 360 Flatmates, FlatMate.in, NoBroker and Roomies.",
      "Compare local inventory and contact costs using the links below.",
    ],
    criteria: FLATMATE_CRITERIA,
    rankRule:
      "Use these questions to compare services. Confirm local availability, charges and conditions directly with each provider.",
    products: FLATMATE_PRODUCTS,
    faqs: FLATMATE_FAQS,
  },
  {
    slug: "best-roommate-finder-apps-india",
    title: "Best roommate finder apps India",
    description:
      "Compare roommate finder apps in India: 360 Flatmates, FlatMate.in, NoBroker and Roomies. The criteria and sources match our flatmate list.",
    answer: [
      "For roommate search in India, compare four products: 360 Flatmates, FlatMate.in, NoBroker and Roomies.",
      "Check whether you can compare daily routines and arrange a visit before committing.",
    ],
    criteria: ROOMMATE_CRITERIA,
    rankRule:
      "Use these questions to compare services. Confirm local availability, charges and conditions directly with each provider.",
    products: FLATMATE_PRODUCTS,
    faqs: ROOMMATE_FAQS,
  },
  {
    slug: "best-pg-finder-apps-gurgaon",
    title: "Best PG finder apps Gurgaon",
    description:
      "Compare PG finder apps in Gurgaon: Stanza Living, Zolo, 360 Flatmates and FlatMate.in. Check prices, stays and shared-flat alternatives.",
    answer: [
      "Stanza Living and Zolo run their own PG properties in Gurgaon, and each states its rents on its own website.",
      "Use FlatMate.in for PG search and 360 Flatmates for a shared-flat alternative when rooms are available.",
    ],
    criteria: PG_CRITERIA,
    rankRule:
      "Use these questions to compare services. Confirm local availability, charges and conditions directly with each provider.",
    products: PG_PRODUCTS,
    faqs: PG_FAQS,
  },
];

/** Short link text for a source URL: the host, numbered when one product cites the same host more than once. */
export function sourceLabels(sources: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return sources.map((source) => {
    const host = new URL(source).hostname.replace(/^www\./, "");
    const count = (seen.get(host) ?? 0) + 1;
    seen.set(host, count);
    return count === 1 ? host : `${host} (${count})`;
  });
}

/** JSON-LD for one page. The FAQ entries are the same objects that the page renders. */
export function bestPageJsonLd(page: BestPage): object[] {
  return [
    buildFaqPageSchema(page.faqs),
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: page.title,
      description: page.description,
      numberOfItems: page.products.length,
      itemListOrder: "https://schema.org/ItemListUnordered",
      publisher: { "@id": ORG_ID },
      itemListElement: page.products.map((product, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: product.name,
        url: product.sources[0],
      })),
    },
    buildBreadcrumbJsonLd([{ name: "Home", item: HOME_URL }, { name: page.title }]),
  ];
}
