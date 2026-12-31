import { expect, test } from "@playwright/test";

test("demo controls play Momo's story on the bracelet and Sam's phone", async ({
  page,
}) => {
  await page.goto("/#/together");
  await page.getByRole("button", { name: "Momo’s story" }).click();
  const phone = page.getByLabel("Sam’s phone");
  const next = page.getByRole("button", { name: "Next", exact: true });
  await expect(page.getByLabel("WayHome bracelet with Momo")).toBeVisible();
  await expect(phone).toContainText("All is calm");
  await next.click();
  await expect(phone).toContainText("Mum may be lost");

  // Any scene can be opened directly.
  await page.getByRole("button", { name: "Home: bakery" }).click();
  await expect(page.getByTestId("watch-direction-arrow")).toHaveAttribute(
    "data-turn",
    "left",
  );
  await page.getByRole("button", { name: "Calls her son" }).click();
  await phone.getByRole("button", { name: "Answer" }).click();
  await expect(phone).toContainText("CONNECTED");
  await next.click();
  const yes = phone.getByRole("button", { name: "Yes, call them for me" });
  await expect(yes).toBeInViewport({ ratio: 1 });
  await yes.click();
  await expect(phone).toContainText("Help is on the way");

  await page.getByRole("button", { name: "Exit story" }).click();
  await expect(page.getByLabel("Caregiver phone interface")).toBeVisible();
  await expect(page.getByRole("button", { name: "Walk home" })).toBeEnabled();
});
