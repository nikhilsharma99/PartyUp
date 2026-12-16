// @vitest-environment node
import { test, expect, vi, afterEach } from "vitest";
import { atlasUri } from "./atlas.mjs";
import { NextRequest } from "next/server";
import { POST, GET } from "./app/api/[action]/route.js";
vi.mock("firebase-admin/app", () => ({
  initializeApp: vi.fn(),
  getApps: () => [{}],
}));
vi.mock("firebase-admin/auth", () => ({
  getAuth: () => ({
    verifyIdToken: async (token) => {
      if (token !== "fixture") throw Error("Rejected");
      return { uid: "fake-user", firebase: { sign_in_provider: "google.com" } };
    },
  }),
}));
afterEach(() => vi.unstubAllEnvs());
test("Atlas requires an explicit database and SRV host", () => {
  for (const value of [
    "mongodb://localhost/test",
    "mongodb+srv://cluster.mongodb.net/",
    "mongodb+srv://example.org/db",
  ]) {
    vi.stubEnv("MONGODB_URI", value);
    expect(atlasUri).toThrow();
  }
  vi.stubEnv(
    "MONGODB_URI",
    "mongodb+srv://cluster.example.mongodb.net/partyup?retryWrites=true",
  );
  expect(atlasUri()).toContain("/partyup?");
});
test("mocked Firebase verification creates one persistent profile and rejects invalid identities", async () => {
  vi.stubEnv("MONGODB_URI", "");
  vi.stubEnv("DB_FILE", ":memory:");
  const login = (token) =>
    POST(
      new NextRequest("http://localhost/api/google", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      }),
      { params: { action: "google" } },
    );
  expect((await login("bad")).status).toBe(401);
  async function dashboard() {
    const { token } = await (await login("fixture")).json();
    const res = await GET(
      new NextRequest("http://localhost/api/dashboard", {
        headers: { authorization: "Bearer " + token },
      }),
      { params: { action: "dashboard" } },
    );
    expect(res.status).toBe(200);
    return res.json();
  }
  const first = await dashboard(),
    second = await dashboard();
  expect(first.me.id).toEqual(second.me.id);
  expect(first.me.games).toEqual({});
  expect(second.players).toHaveLength(24);
});

test("Google login rejects a missing ID token", async () => {
  const response = await POST(
    new NextRequest("http://localhost/api/google", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    }),
    { params: { action: "google" } },
  );
  expect(response.status).toBe(401);
});
test("configuration diagnostics never echo a credential", async () => {
  const { checkFirebase, checkAtlas } = await import("./integrations.mjs");
  const secret = "fixture-do-not-echo";
  vi.stubEnv("MONGODB_URI", secret);
  expect(await checkAtlas()).toMatch(/^Invalid Atlas/);
  expect(await checkAtlas()).not.toContain(secret);
  expect(
    await checkFirebase({ NEXT_PUBLIC_FIREBASE_API_KEY: secret }),
  ).not.toContain(secret);
  expect(
    await checkFirebase({
      NEXT_PUBLIC_FIREBASE_API_KEY: secret,
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: "partyup-test",
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "other.firebaseapp.com",
      GOOGLE_APPLICATION_CREDENTIALS: secret,
    }),
  ).toContain("different project");
});
