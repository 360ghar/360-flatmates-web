import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { render, screen } from "@/test-utils";
import { ListingCard, type ListingCardData } from "@/features/listings/components/ListingCard";

const listing: ListingCardData = {
  id: "listing-1",
  title: "Sunny room in Indiranagar",
  price: 25000,
  locality: "Indiranagar",
  city: "Bangalore",
};

describe("ListingCard", () => {
  it("calls the open handler only once from the button", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();

    render(<ListingCard listing={listing} onOpen={onOpen} />);

    await user.click(screen.getByRole("button", { name: /contact/i }));

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith("listing-1");
  });

  it("opens the listing from its title", async () => {
    const onOpen = vi.fn();
    render(<ListingCard listing={listing} onOpen={onOpen} />);
    await userEvent.setup().click(screen.getByRole("button", { name: listing.title }));
    expect(onOpen).toHaveBeenCalledWith("listing-1");
  });
});
