import { expect, test } from "@playwright/test";

test("the side-by-side demo runs the real phone app and the current bracelet", async ({
  page,
}) => {
  await page.goto("/#/together");
  const phone = page.frameLocator('iframe[title="Sam’s phone app"]');
  const bracelet = page.getByLabel("WayHome bracelet with Momo");
  const next = page.getByRole("button", { name: "Next", exact: true });
  await expect(phone.getByText("Inside the home area")).toBeVisible();
  await next.click();
  await expect(phone.getByText("Mum may be lost").first()).toBeVisible();

  // Any scene can be opened directly.
  await page.getByRole("button", { name: "Home: bakery" }).click();
  await expect(page.getByTestId("watch-direction-arrow")).toHaveAttribute(
    "data-turn",
    "left",
  );
  await page.getByRole("button", { name: "Calls her son" }).click();
  await phone.getByRole("button", { name: "Answer" }).click();
  await expect(phone.getByText("CONNECTED", { exact: true })).toBeVisible();
  await expect(bracelet.locator(".voice-watch-call.is-connected")).toBeVisible();
  await next.click();
  await phone.getByRole("button", { name: "Yes, call them for me" }).click();
  await expect(phone.getByText("Help is on the way")).toBeVisible();
  await next.click();
  await expect(phone.getByText("Help is on the way")).toBeHidden();
});

test("bracelet pages follow the finger, with Momo in the middle", async ({
  page,
}) => {
  await page.goto("/#/together");
  const screen = page.locator(".momo-bracelet .story-screen-aperture");
  const phone = page.frameLocator('iframe[title="Sam’s phone app"]');
  await expect(phone.getByText("Inside the home area")).toBeVisible();
  const swipe = async (dx: number) => {
    const box = (await screen.boundingBox())!;
    const x = box.x + box.width / 2,
      y = box.y + box.height * 0.3;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 4 });
    await page.mouse.up();
  };
  await swipe(60);
  await expect(screen).toHaveAttribute("data-page", "tag");
  await expect(page.getByText("If I seem lost, please call:")).toBeInViewport();
  await swipe(-60);
  await expect(screen).toHaveAttribute("data-page", "momo");
  await swipe(-60);
  await expect(screen).toHaveAttribute("data-page", "heart");

  await page.getByRole("button", { name: "Call family" }).click();
  await phone.getByRole("button", { name: "Answer" }).click();
  await expect(page.getByText("Family answered")).toBeVisible();
  await page.getByRole("button", { name: "End call" }).click();
  await expect(page.getByText("beats per minute")).toBeVisible();

  // A tap on Momo is Next.
  await swipe(60);
  await screen.click();
  await expect(page.locator('[aria-current="step"]')).toContainText(
    "Momo notices",
  );
});

test("holding the bracelet for 3 s sends an SOS the caregiver must resolve", async ({
  page,
}) => {
  await page.goto("/#/together");
  const phone = page.frameLocator('iframe[title="Sam’s phone app"]');
  await expect(phone.getByText("Inside the home area")).toBeVisible();
  await page
    .locator(".momo-bracelet .story-screen-aperture")
    .click({ delay: 3200 });
  await expect(phone.getByText("Mum asked for help").first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Momo notices" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: /Help received/ }).click();
  await page.getByRole("button", { name: /Caregiver confirms/ }).click();
  await expect(page.getByRole("button", { name: "Momo notices" })).toBeEnabled();
});

for (const [width, height] of [
  [1440, 900],
  [1280, 720],
  [880, 700],
  [390, 844],
])
  test(`the current demo has no sideways scroll at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/#/together");
    await expect(page.locator(".momo-bracelet")).toBeVisible();
    const over = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth - innerWidth,
      y: document.documentElement.scrollHeight - innerHeight,
    }));
    expect(over.x).toBeLessThanOrEqual(1);
    if (width > 800) expect(over.y).toBeLessThanOrEqual(2);
  });
