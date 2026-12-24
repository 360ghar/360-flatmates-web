import { waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@/test-utils";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));

import { MatchesPage } from "@/features/matches/pages/MatchesPage";

beforeEach(() => {
  request.mockReset().mockImplementation(async ({ method }: { method: string }) =>
    method === "GET"
      ? { items: [{ id: 42, peer: { id: 7, full_name: "Aditi Rao" } }], has_more: false, next_cursor: null }
      : { id: 42, status: "unmatched" }
  );
});

it("lets the user unmatch, like the Matches tab of Likes", async () => {
  render(<MatchesPage />);

  fireEvent.click(await screen.findByRole("button", { name: /unmatch/i }));

  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ method: "PUT", path: "/flatmates/matches/42/unmatch" }))
  );
});
