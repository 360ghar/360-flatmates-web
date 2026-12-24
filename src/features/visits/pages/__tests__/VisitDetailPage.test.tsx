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

function openVisit(status: string) {
  request.mockReset().mockResolvedValue({
    id: 5,
    property_id: 9,
    visit_context: "flatmate_meet",
    scheduled_date: "2099-01-02T10:00:00Z",
    status
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/visits/5"]}>
        <Routes>
          <Route path="/visits/:id" element={<VisitDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

it("lets the user accept a suggested new time", async () => {
  openVisit("reschedule_suggested");

  fireEvent.click(await screen.findByRole("button", { name: "Confirm visit" }));

  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ method: "PUT", path: "/flatmates/visits/5", body: { status: "confirmed" } })
    )
  );
});

it("offers no Confirm on a visit that is already confirmed", async () => {
  openVisit("confirmed");

  expect(await screen.findByRole("button", { name: "Reschedule" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Confirm visit" })).not.toBeInTheDocument();
});
