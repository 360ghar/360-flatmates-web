import { screen } from "@testing-library/react";
import { render } from "@/test-utils";
import { ProfileListingSection } from "@/features/swipe/components/ProfileListingSection";
import type { SwipeProfile } from "@/features/swipe/lib/swipeDeck.types";

it("names an amenity and its stored feature value once, as words", () => {
  const profile = { id: "p1", name: "Asha", matchScore: 80, hasListing: true, amenities: ["WiFi", "Lift"], features: ["wifi", "power_backup"] } as SwipeProfile;
  render(<ProfileListingSection profile={profile} />);
  expect(screen.getByText("WiFi, Lift, Power backup")).toBeInTheDocument();
});
