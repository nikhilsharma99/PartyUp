import { test, expect } from "@playwright/test";
import { existsSync } from "node:fs";

if (existsSync("public/companion/main.dart.js")) {
  for (const width of [390, 820, 1440]) {
    test("Flutter shared API " + width, async ({ page }) => {
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/companion/index.html");
      await page.locator("flt-glass-pane").waitFor({ state: "attached" });
      async function clickApi(action, name) {
        const response = page.waitForResponse((r) =>
          r.url().endsWith("/api/" + action),
        );
        await page.getByRole("button", { name, exact: true }).first().click();
        const result = await response;
        expect(result.status()).toBe(200);
        await page.waitForTimeout(500);
        return result.json();
      }
      const snap = async (name) => {
        await page.mouse.move(2, 2);
        await page.waitForTimeout(600);
        await page.screenshot({
          path: "../after/" + width + "/" + name + ".png",
        });
      };
      await page.getByRole("button", { name: "Demo login" }).waitFor();
      await snap("11-flutter-login");
      const initial = await clickApi("dashboard", "Demo login");
      expect(initial.players.length).toBe(23);
      await page.screenshot({ path: "../docs/flutter-" + width + ".png" });
      await snap("12-flutter-home");
      await expect(page.getByRole("progressbar")).toHaveCount(0);
      await page.getByRole("tab", { name: "Parties" }).click();
      await snap("13-flutter-parties");
      const joined = await clickApi("join", "Join");
      expect(joined.parties[0].members).toContain(initial.me.id);
      const left = await clickApi("leave", "Leave");
      expect(left.parties[0].members).toEqual(initial.parties[0].members);
      await page.getByRole("tab", { name: "Players" }).click();
      await snap("14-flutter-players");
      await page.getByRole("button", { name: /Luna/ }).first().click();
      await snap("15-flutter-profile");
      await expect(page.locator("body")).toMatchAriaSnapshot(
        "- text: /Team player looking for a regular squad/",
      );
      expect(errors).toEqual([]);
    });
  }
}
