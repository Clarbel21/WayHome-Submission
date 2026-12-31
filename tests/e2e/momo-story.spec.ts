import { expect, test } from "@playwright/test";

test("the side-by-side demo runs the real phone app and the current bracelet", async ({
  page,
}) => {
  await page.goto("/#/together");
  const phone = page.frameLocator('iframe[title="Sam’s phone app"]');
  const bracelet = page.getByLabel("WayHome bracelet with Momo");
  const next = page.getByRole("button", { name: "Next", exact: true });
  const chip = (name: string) => page.getByRole("button", { name });
  const step = page.locator('[aria-current="step"]');
  await expect(phone.getByText("Inside the home area")).toBeVisible();
  await expect(step).toHaveCount(0);
  await next.click();
  await expect(phone.getByText("Mum left the home area").first()).toBeVisible();
  // Momo offers to guide her; yes starts the walk home.
  const arrow = page.getByTestId("watch-direction-arrow");
  await expect(
    bracelet.getByText("Would you like help getting home?", { exact: true }),
  ).toBeVisible();
  await chip("Yes, please").click();
  await expect(arrow).toHaveAttribute("data-turn", "straight");
  await expect(phone.getByText("On the way home")).toBeVisible();
  await expect(step).toContainText("2/5");
  // Not now: the walk is skipped.
  await chip("Walks out of safe zone").click();
  await chip("Not now").click();
  await expect(chip("Yes, please")).toBeHidden();
  await next.click();
  await expect(step).toContainText("Calls family");
  await phone.getByRole("button", { name: "Answer" }).click();
  await expect(phone.getByText("CONNECTED", { exact: true })).toBeVisible();
  await expect(
    bracelet.locator(".voice-watch-call.is-connected"),
  ).toBeVisible();
  await bracelet.getByRole("button", { name: "End call" }).click();
  await expect(phone.getByText("Call ended.")).toBeVisible();
  await expect(bracelet.locator(".voice-watch-call")).toHaveCount(0);

  // Next plays the whole walk before the following situation.
  await next.click();
  await expect(phone.getByText("CONNECTED", { exact: true })).toBeHidden();
  await expect(arrow).toHaveAttribute("data-turn", "straight");
  await expect(phone.getByText("On the way home")).toBeVisible();
  await next.click();
  await expect(arrow).toHaveAttribute("data-turn", "left");
  await next.click();
  await expect(step).toContainText("3/4");
  await next.click();
  await expect(phone.getByText("Inside the home area")).toBeVisible();
  await next.click();
  await expect(step).toContainText("Talks to Momo");
  await expect(
    phone.getByText("A little room for an ordinary day."),
  ).toBeVisible();
  await expect(phone.getByRole("status", { name: /notification/ })).toHaveCount(
    0,
  );
  await next.click();
  await expect(bracelet.getByLabel("Connected, battery 12%")).toBeVisible();
  await expect(
    phone.getByText("Bracelet battery is low").first(),
  ).toBeVisible();
  await next.click();
  await expect(bracelet.getByLabel("Connected, battery 12%")).toHaveCount(0);
  await phone.getByRole("button", { name: "Yes, call them for me" }).click();
  await expect(phone.getByText("Help is on the way")).toBeVisible();
  await expect(chip("Start again")).toBeVisible();

  // Any situation can be opened directly, again and in any order.
  await chip("Low battery").click();
  await expect(phone.getByText("Help is on the way")).toBeHidden();
  await expect(phone.getByText("Inside the home area")).toBeVisible();
  await chip("Calls police").click();
  await expect(
    phone.getByRole("button", { name: "Yes, call them for me" }),
  ).toBeVisible();
});

test("the demo header leads back to the homepage", async ({ page }) => {
  await page.goto("/#/together");
  const header = page.getByRole("banner").first();
  await expect(header.getByText("Earlier version")).toHaveCount(0);
  await expect(header.getByText("Caregiver Mode")).toHaveCount(0);
  await expect(header.getByText("Exit demonstration")).toHaveCount(0);
  await expect(header.getByRole("link", { name: "WayHome" })).toHaveAttribute(
    "href",
    "#/overview",
  );
  await header.getByRole("link", { name: "Back to homepage" }).click();
  await expect(page).toHaveURL(/#\/overview$/);
  await expect(page.getByText("One gentle companion").first()).toBeVisible();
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
    "Walks out of safe zone",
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
    page.getByRole("button", { name: "Low battery" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: /Help received/ }).click();
  await page.getByRole("button", { name: /Caregiver confirms/ }).click();
  await expect(page.getByRole("button", { name: "Low battery" })).toBeEnabled();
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
