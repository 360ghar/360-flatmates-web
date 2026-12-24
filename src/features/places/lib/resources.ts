/** The build and the public router use the same editorial catalogue. */
export interface Resource {
  slug: string;
  comparison?: {question:string; answer:string}[];
  title: string;
  answer: string;
  sections: [string, string][];
  source?: string;
}

const guides: Resource[] = [
  {
    slug: "list-a-room", title: "How to post a room for rent",
    answer: "Give people the monthly cost per person, move-in date and room type upfront. Posting a room on 360 Flatmates is free.",
    sections: [
      ["Write a useful headline", "Try “Private room in a shared 3 BHK near HSR Layout, available 1 July”. Name the neighbourhood and the kind of room. Keep flat numbers, phone numbers and identity documents out of the listing."],
      ["Show the whole cost", "Separate rent from maintenance, electricity and shared services. For example, ₹15,000 rent plus ₹1,200 maintenance costs ₹16,200 a month before utilities. List the refundable deposit separately."],
      ["Make the visit count", "Photograph the actual bedroom, bathroom and shared kitchen with permission. Describe quiet hours, cooking, guests and pets. Confirm the date and price in chat before a visit. Update the listing when the room is taken."]
    ]
  },
  {
    slug: "replacement-flatmate", title: "How to find a replacement flatmate",
    answer: "Agree on a handover date, outstanding bills and the deposit with the household before advertising the vacancy.",
    sections: [
      ["Before you post", "Check the agreement and ask the owner about the process for changing occupants. List furniture that stays, items for sale and any one-off costs separately. Agree who will arrange visits."],
      ["Introduce the household", "Describe a normal weekday. A person joining a night-shift household needs to know when people cook, sleep and take calls. Arrange a conversation with everyone sharing the space."],
      ["Handover checklist", "Record meter readings, keys, room condition and the date each person stops paying rent. Confirm in writing who returns the deposit and when. Remove the vacancy once the handover is agreed."]
    ]
  },
  {
    slug: "pg-vs-shared-flat", title: "PG or shared flat? Compare monthly costs",
    answer: "A paying guest room can bundle meals and cleaning. A shared flat lets you choose which services to split. Compare the same set of costs in both quotes.",
    sections: [
      ["Start with an itemised quote", "Check meals per week, Wi-Fi, laundry, electricity caps, cleaning, parking and travel. Ask how many people share the bathroom and whether the quoted rent is per bed or per room."],
      ["Worked example", "Suppose a PG costs ₹16,000 including meals, plus ₹800 for power. A ₹12,000 room with ₹3,500 food, ₹1,000 maintenance and ₹800 power costs ₹17,300. The PG saves ₹500 monthly in this example. These figures are illustrative."],
      ["Check daily routines", "Ask about kitchen access, visitors, curfew and notice periods. A late shift can make a meal plan much less valuable. Compare refundable deposits separately from recurring costs."]
    ]
  },
  {
    slug: "rent-split-calculator", title: "Rent split and move-in cost calculator",
    answer: "Divide shared rent and recurring bills by the number of occupants. Add each person’s deposit and one-time expenses to estimate the cash needed at move-in.",
    sections: [
      ["Equal shares", "Three people splitting ₹45,000 rent and ₹6,000 monthly bills pay ₹17,000 each. With a shared ₹90,000 deposit and ₹3,000 moving costs, each needs ₹48,000 for the first month including the deposit."],
      ["Different room sizes", "Agree a premium for a private bathroom or larger room. If two people share ₹30,000 and one pays ₹4,000 more, their shares are ₹17,000 and ₹13,000. Split common bills independently."]
    ]
  },
  {
    slug: "flatmate-compatibility-test", title: "Flatmate compatibility test",
    answer: "Try three changes to a sample household and see how the match changes. The interactive example keeps food, smoking, drinking and work habits the same.",
    sections: [
      ["How the example works", "Sleep and cleanliness each contribute 20%. Food and guest policy each contribute 15%. Work style, smoking and drinking each contribute 10%. Budget and area are separate search considerations."],
      ["How to use a score", "Ask what a mismatch means in practice. Someone who enjoys visitors might agree to weekend visits only. A score cannot predict whether a household will work. Discuss any non-negotiable habits before moving."]
    ]
  },
  {
    slug: "roommate-interview", title: "Questions to ask a potential roommate",
    answer: "Ask for examples of a normal week, a busy week and the last disagreement over money or chores.",
    sections: [
      ["Money", "Who pays the owner, when do bills arrive and how are receipts shared? What happens if a flatmate moves out early? Who owns the shared furniture?"],
      ["Time and space", "When do you take work calls, cook and sleep? How much notice do overnight guests need? Where do you keep food, shoes and laundry?"],
      ["Try a concrete situation", "Imagine one person has an early exam and another is hosting dinner. Agree on an end time, who cleans up and how to raise a concern privately."]
    ]
  }
];

const alternatives = [
  ["nobroker", "NoBroker", "https://www.nobroker.in/", "If you are comparing a whole flat with a single room, ask who finds the other occupants and who covers a vacant bedroom. Check any contact plan before budgeting."],
  ["facebook-groups", "Facebook Groups", "https://www.facebook.com/groups/", "In a group, check the original post date and confirm the poster still lives there. Compare the household’s written expectations with a compatibility profile before arranging a visit."],
  ["housing", "Housing.com", "https://housing.com/", "Check whether a property quote covers the entire home. Ask about furnishing, deposit and maintenance. For a spare room, also ask the people staying about their guest policy."],
  ["magicbricks", "Magicbricks", "https://www.magicbricks.com/", "Separate PG bed prices from private-room quotes. Check occupancy, meals and electricity caps before comparing a managed stay with a shared apartment."],
  ["flatmate-india", "FlatMate.in", "https://flatmate.in/", "Try both searches for the same move-in date and area. Compare how many recent posts match your budget, then check how the household handles cooking and overnight visitors."]
] as const;

export const comparisons: Resource[] = alternatives.map(([slug, name, source, advice]) => ({
  slug: "compare/360-flatmates-vs-" + slug,
  title: "360 Flatmates vs " + name,
  answer: "Use 360 Flatmates to compare daily routines alongside a room search in Bengaluru or Gurugram. Check " + name + " for current options in the same area.",
  source,
  comparison: [
    { question: "How should I compare costs on " + name + " and 360 Flatmates?", answer: "Use the same move-in date. Add maintenance and bills to the rent per person, then compare the deposit and any contact fee separately." },
    { question: "How do I check household compatibility?", answer: "On 360 Flatmates, compare seven daily habits. When contacting someone through " + name + ", ask about the same routines before arranging a visit." }
  ],
  sections: [
    ["When to use each", advice],
    ["Run the same search", "Use the same neighbourhood, date and all-in monthly budget on both services. Count only available rooms you could visit. Ask about deposits and any fees before sharing contact details."],
    ["What 360 Flatmates offers", "Searching, matching and posting are free. You can discuss routines and schedule visits in the app. Availability varies by area. 360Ghar publishes this comparison and makes 360 Flatmates."]
  ]
}));

export const resources: Resource[] = [
  { slug: "guides", title: "Flatmate guides and tools", answer: "Plan a move, split household costs or find someone to take a spare room.", sections: [] },
  ...guides, ...comparisons
];
