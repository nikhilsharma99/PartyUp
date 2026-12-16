import { test, expect } from "@playwright/test";
test("REST persistence and contested final slot", async ({ playwright }) => {
  async function login(id) {
    let api = await playwright.request.newContext({
      baseURL: "http://127.0.0.1:3226",
    });
    expect((await api.post("/api/demo", { data: { id } })).ok()).toBeTruthy();
    return api;
  }
  let [a, b, c] = await Promise.all(["7", "8", "9"].map(login));
  let dashboard = async (api) => (await api.get("/api/dashboard")).json();
  let db = await dashboard(a);
  expect(db.players.length).toBe(23);
  let profile = { ...db.me, name: "Test Player" };
  expect((await a.post("/api/profile", { data: profile })).ok()).toBeTruthy();
  expect((await dashboard(a)).me.name).toBe(profile.name);
  let party = (
    await (
      await a.post("/api/create", {
        data: { ...db.parties[0], capacity: 2, hours: 1 },
      })
    ).json()
  ).parties[0];
  let options = { data: { id: party.id } };
  expect((await b.post("/api/delete", options)).status()).toBe(403);
  let joins = await Promise.all(
    [b, c].map((api) => api.post("/api/join", options)),
  );
  expect(joins.map((x) => x.status()).sort()).toEqual([200, 409]);
  expect((await dashboard(a)).parties[0].members.length).toBe(2);
  expect(
    (await (joins[0].ok() ? b : c).post("/api/leave", options)).ok(),
  ).toBeTruthy();
  expect((await a.post("/api/delete", options)).ok()).toBeTruthy();
  await a.post("/api/profile", { data: db.me });
});
for (let width of [1440, 820, 390])
  test("dashboard " + width, async ({ page }) => {
    let errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("401"))
        errors.push(m.text());
    });
    page.on("response", (r) => {
      if (
        r.status() >= 400 &&
        !(r.status() === 401 && r.url().endsWith("dashboard"))
      )
        errors.push(r.url());
    });
    await page.setViewportSize({ width, height: 960 });
    await page.goto("/");
    let click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await click("Demo login");
    await expect(page.getByText("Top matches")).toBeVisible();
    await page.mouse.move(2, 2);
    await page.waitForTimeout(500);
    await page.screenshot({ path: "../docs/" + width + ".png" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await click("Party finder");
    await page.getByLabel("Search").fill("Valorant");
    await click("Filters");
    await page.getByLabel("game", { exact: true }).selectOption("Valorant");
    await expect(page.locator("article").first()).toContainText("Valorant");
    await click("Join party");
    await click("Leave");
    await expect(page.getByText("You left the party")).toBeVisible();
    await click("Create party");
    await click("Publish party");
    await click("Delete");
    await expect(page.getByText("Party deleted")).toBeVisible();
    await click("Players");
    await page.locator(".player").first().click();
    await click("Close");
    await click("Profile");
    await page.getByLabel("Username").fill("Nova" + width);
    await click("Save profile");
    await expect(page.getByText("Profile saved")).toBeVisible();
    await page.getByLabel("Username").fill("Nova");
    await click("Save profile");
    await expect(page.locator("header")).toContainText(/^ProfileNONova$/);
    expect(errors).toEqual([]);
  });

test("combined filters, roster, session and invalid writes", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Demo login").click();
  await page.getByText("Filters").click();
  for (const [key, value] of Object.entries({
    game: "Counter-Strike 2",
    rank: "Supreme",
    region: "Europe",
    language: "English",
    style: "Casual",
    platform: "PC",
    mic: "Yes",
    slots: "1",
  }))
    await page.getByLabel(key, { exact: true }).selectOption(value);
  await expect(page.locator("article")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Members of Counter-Strike 2" })
    .click();
  await page.getByRole("dialog").getByText("Kairo").click();
  await expect(page.getByRole("dialog")).toContainText("Supreme");
  await page.keyboard.press("Escape");
  await page.getByLabel("slots", { exact: true }).selectOption("9");
  await expect(page.getByText(/No parties found/)).toBeVisible();
  expect((await page.request.post("/api/profile", { data: {} })).status()).toBe(
    400,
  );
  await page.reload();
  await expect(page.getByText("Top matches")).toBeVisible();
  await page.getByLabel("Sign out").click();
  await expect(page.getByText("Demo login")).toBeVisible();
  expect((await page.request.get("/api/dashboard")).status()).toBe(401);
});
test("a second session fills the last spot without a reload", async ({
  browser,
  page,
}) => {
  const other = await browser.newContext({ baseURL: "http://127.0.0.1:3226" });
  const host = await other.newPage();
  try {
    await host.request.post("/api/demo", { data: { id: "7" } });
    await host.goto("/");
    await expect(host.getByText("Top matches")).toBeVisible();
    await page.goto("/");
    await page.getByText("Demo login").click();
    await expect(page.getByText("Top matches")).toBeVisible();
    const db = await (await host.request.get("/api/dashboard")).json();
    const party = (
      await (
        await host.request.post("/api/create", {
          data: { ...db.parties[0], capacity: 2, hours: 1 },
        })
      ).json()
    ).parties[0];
    try {
      await page.reload();
      const card = page.locator("article").first();
      await expect(card).toContainText("1/2");
      await page.getByLabel("Search").fill(party.game);
      expect(
        (await host.request.post("/api/demo", { data: { id: "8" } })).ok(),
      ).toBeTruthy();
      expect(
        (await host.request.post("/api/join", { data: { id: party.id } })).ok(),
      ).toBeTruthy();
      await expect(card.getByRole("button", { name: "Full" })).toBeDisabled({
        timeout: 16000,
      });
      await expect(page.getByLabel("Search")).toHaveValue(party.game);
    } finally {
      await host.request.post("/api/demo", { data: { id: "7" } });
      await host.request.post("/api/delete", { data: { id: party.id } });
    }
  } finally {
    await other.close();
  }
});
