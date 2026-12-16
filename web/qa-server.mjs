import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
export default async function setup() {
  const url = "http://127.0.0.1:3226";
  const ready = () =>
    fetch(url)
      .then((r) => r.ok)
      .catch(() => false);
  if (await ready()) throw Error("QA port busy");
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "3226",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        MONGODB_URI: "",
        DISABLE_DEMO: "false",
        DB_FILE: "qa-" + Date.now() + ".sqlite",
      },
    },
  );
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error("QA server exited");
    if (await ready())
      return async () => {
        server.kill();
      };
    await delay(200);
  }
  server.kill();
  throw Error("QA server timed out");
}
