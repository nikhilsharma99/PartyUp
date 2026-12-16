import { cpSync, existsSync } from "node:fs";
if (!existsSync("../mobile/build/web/main.dart.js"))
  throw Error("Build Flutter web first");
cpSync("../mobile/build/web", "public/companion", { recursive: true });
console.log("Open /companion/index.html on the Next server");
