import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ScrollProgressBar } from "../ScrollProgressBar";

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (run: () => void) => { run(); return 1; });
  vi.stubGlobal("innerHeight", 800);
  Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, value: 2800 });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document.documentElement, "scrollHeight");
});

it.each([[0, "0%"], [1000, "50%"], [2000, "100%"]])("shows how far %i px is into the page", (scrollY, width) => {
  const { container } = render(<ScrollProgressBar />);
  vi.stubGlobal("scrollY", scrollY);
  act(() => void window.dispatchEvent(new Event("scroll")));
  expect(container.querySelector(".scroll-progress-bar")).toHaveStyle({ width });
});
