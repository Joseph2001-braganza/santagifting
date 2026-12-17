import { test, expect } from "@playwright/test";
test("featured letter, personal notes, gift drawer and PNG studio work", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /Whose Santa\s*will you be\?/,
  );
  const featured = page.locator(".featured-letter");
  await expect(featured).toContainText("Aarav Mehta");
  await expect(featured.getByRole("heading")).toHaveText("Filter coffee kit");
  await featured.locator("summary").press("Enter");
  await expect(featured.locator("details")).toHaveAttribute("open", "");
  await expect(featured.locator(".letter-note-list")).toContainText(
    "Make one for me someday!",
  );
  await featured.locator("summary").press("Enter");
  await featured
    .getByRole("button", { name: "Send a gift card", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "₹250", exact: true }).click();
  await page.getByRole("button", { name: "Send ₹250 of joy" }).click();
  await expect(page.locator(".relay-box")).toContainText(
    "@gifts.sleighmail.in",
  );
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.goto("/aarav");
  await page.getByRole("button", { name: "Generate X postcard" }).click();
  await expect(page.locator(".studio-preview img")).toBeVisible();
  const src = await page.locator(".studio-preview img").getAttribute("src");
  const res = await page.request.get(src!);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
  await page.getByRole("button", { name: "Live milestone" }).click();
  await page.getByRole("button", { name: "Close dialog" }).click();
});
test("simulator rejects spoofed mail and accepts real gift; owner controls protected", async ({
  page,
}) => {
  await page.goto("/aarav");
  await page.getByRole("button", { name: /Santa’s sandbox/ }).click();
  await page
    .getByRole("button", { name: "Simulate spoofed email attack" })
    .click();
  await expect(page.locator(".webhook-log")).toContainText(
    "403 DKIM_VERIFICATION_FAILED",
  );
  await page
    .getByRole("button", { name: "Simulate verified Amazon gift" })
    .click();
  await expect(page.locator(".webhook-log")).toContainText(
    "verified → forwarded",
  );
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/auth/);
  await page
    .getByRole("button", { name: "Explore the demo dashboard" })
    .click();
  await expect(page).toHaveURL(/dashboard/);
  await page.getByRole("button", { name: "Gift history", exact: true }).click();
  await expect(page.getByText("Delivered little kindnesses")).toBeVisible();
});
test("mobile layout stays within viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
});

test("homepage filters preserve the collection and its gifting rules", async ({
  page,
}) => {
  await page.goto("/");
  const cards = page.locator(".christmas-letter-grid .wish-letter");
  await expect(cards).toHaveCount(4);
  await expect(cards.first().getByRole("heading")).toHaveText(
    "Mechanical keyboard",
  );
  await page.getByRole("button", { name: "Granted 1", exact: true }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.getByRole("heading")).toHaveText("Running shoes");
  await expect(
    cards.getByRole("button", { name: "Send a gift card" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Open wishes 3", exact: true })
    .press("Enter");
  await expect(cards).toHaveCount(3);
  await expect(
    page.locator(".christmas-letter-grid .letter-granted"),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "All wishes 4", exact: true })
    .press("Enter");
  await expect(cards).toHaveCount(4);
});
