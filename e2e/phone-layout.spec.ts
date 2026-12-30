import { expect, seedDevAuth, test } from "./fixtures/test";
import { visit } from "./fixtures/api";

/* Layout faults that only a real browser shows, on a phone-sized screen with motion on. */

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedDevAuth(page);
});

test("Contact owner is on screen before the listing is scrolled", async ({ page }) => {
  await page.goto("/listing/101");
  const contact = page.getByRole("button", { name: "Contact owner" }).last();
  await expect(contact).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect(contact).toBeInViewport({ ratio: 1 });
});

test("the visits calendar fits the screen beside a long listing title", async ({ page }) => {
  const long = { ...visit, property: { ...visit.property, title: "Master bedroom with attached bath in a gated society close to Embassy GolfLinks" } };
  await page.route(/\/api\/v1\/visits(\?|$)/, (route) =>
    route.fulfill({ json: { items: [long], next_cursor: null, has_more: false, limit: 20, total: null } })
  );
  await page.goto("/visits");
  await page.getByRole("radio", { name: "Calendar" }).click();
  await expect(page.getByText(long.property.title)).toBeVisible();
  await expect(page.getByRole("button", { name: "Next month" })).toBeInViewport({ ratio: 1 });
});
