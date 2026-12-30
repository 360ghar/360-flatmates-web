import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import type { ChatMessageData } from "@/features/chat/components/ChatMessageBubble";
import { ChatThread } from "@/features/chat/components/ChatThread";

it("does not render the messages again while the user types", () => {
  const read = vi.fn(() => "Is the room free?");
  const message: ChatMessageData = {
    id: "1",
    sender: "them",
    get text() {
      return read();
    }
  };
  render(<ChatThread participant={{ name: "Asha" }} messages={[message]} />);
  expect(screen.getByText("Is the room free?")).toBeInTheDocument();
  read.mockClear();

  const input = screen.getByRole("textbox", { name: "Type a message" });
  fireEvent.change(input, { target: { value: "Yes" } });

  expect(input).toHaveValue("Yes");
  expect(read).not.toHaveBeenCalled();
});
