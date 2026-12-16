import { connectAtlas, closeAtlas, atlasUri } from "./atlas.mjs";
try {
  atlasUri();
  const m = await connectAtlas();
  await m.connection.db.command({ ping: 1 });
  console.log("Atlas ping succeeded");
} catch {
  console.error(
    "Atlas unavailable. Check MONGODB_URI, database name, Atlas network access and credentials.",
  );
  process.exitCode = 1;
} finally {
  await closeAtlas();
}
