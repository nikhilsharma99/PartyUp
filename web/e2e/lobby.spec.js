import { test, expect } from "@playwright/test";
for (const width of [390, 820, 1440])
  test("lobby navigation and keyboard at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const capture = async (name, fullPage = true) => {
      await page.mouse.move(2, 2);
      await page.waitForTimeout(180);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await page.screenshot({
        path: "../after/" + width + "/" + name + ".png",
        fullPage,
      });
    };
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await page.goto("/");
    await page.getByText("Demo login").waitFor();
    await capture("01-login");
    await click("Demo login");
    await expect(page.getByText("Top matches")).toBeInViewport();
    await expect(page.locator(".featured").first()).toBeInViewport({
      ratio: 0.9,
    });
    await expect(page.locator(".meter").first().locator("i")).toHaveCount(5);
    await capture("02-dashboard");
    await click("Create party");
    await expect(page.getByText("Publish party")).toBeInViewport();
    await capture("03-create", false);
    await page.keyboard.press("Escape");
    await click("Party finder");
    await capture("04-finder");
    await click("Filters");
    await capture("05-filters", false);
    await page.getByLabel("Search").fill("zzzz");
    await expect(page.getByText(/No parties found/)).toBeVisible();
    await capture("06-empty");
    await page.getByText(/No parties found/).click();
    await page
      .getByRole("button", { name: /Members of/ })
      .first()
      .click();
    await capture("07-roster", false);
    await click("Close");
    await click("Players");
    await capture("08-players");
    await page.getByLabel("Find players").fill("Luna");
    await expect(page.locator(".player")).toHaveCount(1);
    await page.locator(".player").press("Enter");
    await expect(page.getByRole("dialog")).toContainText("Current parties");
    await expect(page.getByRole("dialog")).toContainText("Rank 25/25");
    await capture("09-player", false);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await click("Profile");
    await capture("10-profile");
  });

test("network failure shows recovery and keeps the login usable", async ({
  page,
}) => {
  await page.goto("/");
  await page.route("**/api/demo", (route) => route.abort(), { times: 1 });
  await page.getByText("Demo login").click();
  await expect(page.getByRole("status")).toContainText("Connection lost");
  await page.getByText("Demo login").click();
  await expect(page.getByText("Top matches")).toBeVisible();
});
