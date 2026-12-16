import { transact } from "./store.mjs";
try {
  await transact((db) =>
    console.log(db.users.length, "players", db.parties.length, "parties"),
  );
} catch {
  console.error("Seed failed. Verify configuration and database permissions.");
  process.exitCode = 1;
} finally {
  if (process.env.MONGODB_URI) await (await import("./atlas.mjs")).closeAtlas();
}
