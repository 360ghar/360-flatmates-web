import "@testing-library/jest-dom/vitest";
import { screen, fireEvent, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { Routes, Route } from "react-router";
import { render } from "@/test-utils";
import { BlockedUsersPage } from "@/features/settings/pages/BlockedUsersPage";
import { ManagePage } from "@/features/hosting/pages/ManagePage";
import { LikesPage } from "@/features/matches/pages/LikesPage";
import { ChatsPage } from "@/features/chat/pages/ChatsPage";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiClient: { request } }));

const match = { id: 14, peer: { id: 42, full_name: "Ria" } };
const page = (items: unknown[], has_more = false) => ({ items, has_more, next_cursor: null });

beforeEach(() => {
  request.mockReset().mockImplementation(async ({ path }) => {
    if (path === "/flatmates/matches") return page([match], true);
    if (path === "/flatmates/blocks") {
      return page([{ id: 5, blocked_user_id: 42, blocked_user: { display_name: "Ria" } }], true);
    }
    if (path === "/properties/me") return page([{ id: 9, title: "East room" }], true);
    return page([]);
  });
});

it("keeps a known block actionable through confirmation when the next cursor is missing", async () => {
  render(<BlockedUsersPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/incomplete/i);
  fireEvent.click(screen.getByRole("button", { name: "Unblock" }));
  const dialog = screen.getByRole("dialog", { name: "Unblock Ria?" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Unblock" }));
  await waitFor(() => expect(request).toHaveBeenCalledWith({ method: "DELETE", path: "/flatmates/blocks/42" }));
});

it("keeps an incomplete listing inventory linked to the owner controls", async () => {
  render(<Routes>
    <Route path="/" element={<ManagePage />} />
    <Route path="/my-listings/9" element={<p>Owner controls</p>} />
  </Routes>);
  expect(await screen.findByRole("alert")).toHaveTextContent(/incomplete/i);
  fireEvent.click(screen.getByRole("button", { name: "Manage" }));
  expect(await screen.findByText("Owner controls")).toBeVisible();
});

it("keeps Unmatch available by match ID while warning that the list is incomplete", async () => {
  render(<LikesPage />);
  fireEvent.click(screen.getByRole("radio", { name: "Matches" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/incomplete/i);
  fireEvent.click(screen.getByRole("button", { name: "Unmatch" }));
  await waitFor(() => expect(request).toHaveBeenCalledWith({ method: "PUT", path: "/flatmates/matches/14/unmatch" }));
});

it("retains Start chat for a known match and retries matches independently of conversations", async () => {
  render(<ChatsPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/matches.*incomplete/i);
  expect(screen.getByRole("button", { name: "Start chat with Ria" })).toBeEnabled();
  request.mockResolvedValueOnce(page([match]));
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  expect(request.mock.calls.filter(([req]) => req.path === "/flatmates/conversations")).toHaveLength(1);
  expect(request.mock.calls.filter(([req]) => req.path === "/flatmates/matches")).toHaveLength(2);
  expect(screen.getByRole("button", { name: "Start chat with Ria" })).toBeEnabled();
});

it("distinguishes a failed matches read in Chats from a genuinely empty list", async () => {
  request.mockImplementation(async ({ path }) => {
    if (path === "/flatmates/matches") throw new Error("offline");
    return page([]);
  });
  render(<ChatsPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/could not load your matches/i);
  expect(screen.getByText("No conversations yet")).toBeVisible();
  request.mockResolvedValueOnce(page([]));
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
});

it("offers only one chat per match after a cursor loop and submits the known peer ID", async () => {
  request.mockImplementation(async ({ path, method }) => {
    if (path === "/flatmates/matches") return { ...page([match], true), next_cursor: "cycle" };
    return method === "POST" ? { id: 8 } : page([]);
  });
  render(<ChatsPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/incomplete/i);
  fireEvent.click(screen.getByRole("button", { name: "Start chat with Ria" }));
  await waitFor(() => expect(request).toHaveBeenCalledWith({
    method: "POST", path: "/flatmates/conversations", body: { peer_user_id: 42 }
  }));
});

it("never presents a truncated zero-row result as an empty inventory", async () => {
  request.mockResolvedValue(page([], true));
  render(<BlockedUsersPage />);
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText(/No blocked users/)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
});
