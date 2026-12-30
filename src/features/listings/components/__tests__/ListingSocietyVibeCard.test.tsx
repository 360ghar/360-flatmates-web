import { screen } from "@testing-library/react";
import { render } from "@/test-utils";
import { ListingSocietyVibeCard } from "@/features/listings/components/ListingSocietyVibeCard";
import type { Property } from "@/lib/api/types";

it("words the vibe tags like the amenities under them", () => {
  const property = { listing_preferences: { society_amenities: ["gym"], society_vibe_tags: ["quiet", "young_crowd"] } } as unknown as Property;
  render(<ListingSocietyVibeCard property={property} />);
  expect(screen.getByText("Quiet, Young crowd")).toBeInTheDocument();
  expect(screen.getByText("Gym")).toBeInTheDocument();
});
