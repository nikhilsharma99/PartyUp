import { DatabaseSync } from "node:sqlite";
import { seed, check } from "./domain.mjs";
let local, model;
export async function transact(fn, write = false) {
  if (process.env.MONGODB_URI) {
    if (!model) {
      const { connectAtlas } = await import("./atlas.mjs");
      const m = await connectAtlas();
      const initialized =
        m.models.World ||
        m.model(
          "World",
          new m.Schema({ _id: String, data: Object, rev: Number }),
        );
      await initialized.updateOne(
        { _id: "partyup" },
        { $setOnInsert: { data: seed(), rev: 0 } },
        { upsert: true },
      );
      model = initialized;
    }
    for (let i = 0; i < 20; i++) {
      const doc = await model.findById("partyup").lean();
      const result = fn(doc.data);
      if (
        !write ||
        (
          await model.updateOne(
            { _id: doc._id, rev: doc.rev },
            { $set: { data: doc.data }, $inc: { rev: 1 } },
          )
        ).modifiedCount
      )
        return result;
    }
    check(false, "Busy, retry", 503);
  }
  if (!local) {
    local = new DatabaseSync(process.env.DB_FILE || "partyup.sqlite");
    local.exec(
      "PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS world(id INTEGER PRIMARY KEY,data TEXT)",
    );
    local
      .prepare("INSERT OR IGNORE INTO world VALUES(1,?)")
      .run(JSON.stringify(seed()));
  }
  local.exec(write ? "BEGIN IMMEDIATE" : "BEGIN");
  try {
    let db = JSON.parse(local.prepare("SELECT data FROM world").get().data);
    let result = fn(db);
    if (write) local.prepare("UPDATE world SET data=?").run(JSON.stringify(db));
    local.exec("COMMIT");
    return result;
  } catch (e) {
    local.exec("ROLLBACK");
    throw e;
  }
}
