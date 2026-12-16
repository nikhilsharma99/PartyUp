import { checkAtlas, checkFirebase } from "./integrations.mjs";
for (const [name, check] of [
  ["Atlas ping and database read", checkAtlas],
  ["Firebase configuration and Google provider", checkFirebase],
]) {
  let result;
  try {
    result = await check();
  } catch {
    result = "Check failed";
  }
  console.log(name + " — " + result);
  if (result !== "OK") process.exitCode = 1;
}
