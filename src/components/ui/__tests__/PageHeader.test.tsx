import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { PageChromeContext, PageHeader } from "../Layout";

const heading = (title: string, topBarTitle?: string) => {
  render(
    <MemoryRouter>
      <PageChromeContext.Provider value={{ back: "/likes", topBarTitle, shell: true }}>
        <PageHeader title={title} />
      </PageChromeContext.Provider>
    </MemoryRouter>
  );
  return screen.getByRole("heading", { level: 1, name: title });
};

describe("PageHeader on phones", () => {
  it("hides the heading that the top bar already shows", () => {
    expect(heading("Matches", "Matches")).toHaveClass("max-md:sr-only");
  });

  it("keeps a heading that says something else, such as a person's name", () => {
    expect(heading("Priya Sharma", "Profile")).not.toHaveClass("max-md:sr-only");
  });
});
