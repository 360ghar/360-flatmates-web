import { expect, seedDevAuth, test } from "./fixtures/test";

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
