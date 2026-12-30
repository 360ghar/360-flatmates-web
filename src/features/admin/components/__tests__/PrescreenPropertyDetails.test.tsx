import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import type { PropertyDetail } from "@/lib/api/types";
import { PrescreenPropertyDetails } from "../PrescreenPropertyDetails";

it("does not present the owner's own tags as AI flags", () => {
  render(<PrescreenPropertyDetails property={{ id: 1, title: "Room", monthly_rent: 9000, tags: ["vegetarian", "pet_friendly"] } as PropertyDetail} />);
  expect(screen.queryByText(/ai flags/i)).not.toBeInTheDocument();
  expect(screen.getByText("Vegetarian, Pet friendly")).toBeInTheDocument();
});
