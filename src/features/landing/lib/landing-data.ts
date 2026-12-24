export interface FaqItem {
  question: string;
  answer: string;
}

/* Shown on the landing page and emitted as FAQPage JSON-LD, so the two stay
   the same text (Google requires FAQ markup to be visible). */
export const FAQ_ITEMS: FaqItem[] = [
  {
    question: "How do you actually match people?",
    answer:
      "We compare seven habits including sleep, cleanliness, food, smoking, drinking, guests and work style. Check budget and location separately."
  },
  {
    question: "Are the listings real?",
    answer:
      "Confirm rent, deposit and dates with the poster and visit the room before making a decision. Photos are optional."
  },
  {
    question: "Is my data safe?",
    answer:
      "You sign in with a phone OTP, your number is never shared without your say, and we use industry-standard encryption. Your lifestyle answers appear on your profile and in swipe so matches can see how you live. We never sell your data."
  },
  {
    question: "Can I visit before I commit?",
    answer: "Yes. Book a visit from the chat: pick a time and it shows up in Visits for both of you."
  },
  {
    question: "What if a flatmate turns out to be a bad fit?",
    answer:
      "Matching cuts down on bad fits, but if things go wrong you can report or block anyone in the app and find a new match."
  },
  {
    question: "Is it free?",
    answer:
      "Searching, matching and posting a room are free."
  },
  {
    question: "Which cities are you in?",
    answer: "We are live in Bangalore and Gurugram, with more cities to come."
  },
  {
    question: "How do I report someone?",
    answer: "Use Report on any listing, profile or chat. Include the details our team needs to review it."
  }
];
