import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));

import { VisitDetailPage } from "@/features/visits/pages/VisitDetailPage";

const ASKER = 1;
const COUNTERPARTY = 2;

function openVisit(status: string, viewerId = ASKER, context = "flatmate_meet", names = ["Asha", "Ravi"]) {
  const visit = {
    id: 5,
    property_id: 9,
    user_id: ASKER,
    user: { id: ASKER, display_name: names[0] ?? null },
    counterparty_user_id: COUNTERPARTY,
    counterparty_user: { id: COUNTERPARTY, display_name: names[1] ?? null },
    visit_context: context,
    scheduled_date: "2099-01-02T10:00:00Z",
    status
  };
  request.mockReset().mockImplementation(async () => visit);
  const client = new QueryClient();
  client.setQueryData(["bootstrap"], { profile: { id: viewerId } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/visits/5"]}>
        <Routes>
          <Route path="/visits/:id" element={<VisitDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

it("lets the person who asked accept a suggested new time", async () => {
  openVisit("reschedule_suggested", ASKER);

  fireEvent.click(await screen.findByRole("button", { name: "Confirm visit" }));

  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ method: "PUT", path: "/flatmates/visits/5", body: { status: "confirmed" } })
    )
  );
});

// The backend rule (`ensure_may_confirm_meet`): an open meet is confirmed by the
// one of the two who did not propose the time. A property tour has no such rule.
const MAY_CONFIRM: Record<string, Record<string, number[]>> = {
  flatmate_meet: { requested: [COUNTERPARTY], reschedule_suggested: [ASKER] },
  property_tour: { requested: [ASKER, COUNTERPARTY], reschedule_suggested: [ASKER, COUNTERPARTY] }
};
const pairs = ["flatmate_meet", "property_tour"].flatMap((context) =>
  ["requested", "reschedule_suggested", "confirmed", "cancelled", "completed"].flatMap((status) =>
    [ASKER, COUNTERPARTY].map((viewer) => {
      const allowed = MAY_CONFIRM[context]?.[status] ?? [];
      return {
        context,
        status,
        viewer,
        role: viewer === ASKER ? "the person who asked" : "the other person",
        confirm: allowed.includes(viewer),
        waitsFor: allowed.length === 1 && !allowed.includes(viewer) ? (viewer === ASKER ? "Ravi" : "Asha") : null
      };
    })
  )
);

it.each(pairs)("$context, $status, $role: Confirm $confirm, waits for $waitsFor", async (pair) => {
  openVisit(pair.status, pair.viewer, pair.context);
  await screen.findByRole("article");

  expect(screen.queryAllByRole("button", { name: "Confirm visit" })).toHaveLength(pair.confirm ? 1 : 0);
  expect(screen.queryByText(/^Waiting for/)?.textContent ?? null).toBe(
    pair.waitsFor && `Waiting for ${pair.waitsFor} to confirm`
  );
});

it("says who it waits for when that person has no name", async () => {
  openVisit("requested", ASKER, "flatmate_meet", []);

  expect(await screen.findByText("Waiting for the other person to confirm")).toBeInTheDocument();
});

it("offers no Confirm on a visit that is already confirmed", async () => {
  openVisit("confirmed");

  expect(await screen.findByRole("button", { name: "Reschedule" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Confirm visit" })).not.toBeInTheDocument();
});
