import { readFile } from "node:fs/promises";
import { createPrivateKey } from "node:crypto";
import { cert } from "firebase-admin/app";
import { connectAtlas, closeAtlas, atlasUri } from "./atlas.mjs";

export async function checkAtlas() {
  if (!process.env.MONGODB_URI) return "Missing MONGODB_URI";
  try {
    atlasUri();
  } catch {
    return "Invalid Atlas SRV URI or missing database name";
  }
  try {
    const m = await connectAtlas();
    const db = m.connection.db;
    await db.command({ ping: 1 });
    await db
      .collection("worlds")
      .findOne({ _id: "partyup" }, { projection: { _id: 1 } });
    return "OK";
  } catch (e) {
    if (e.code === 18)
      return "Authentication failed. Check database user and encoded password";
    if (e.code === 13) return "Database read denied. Check the user role";
    return "Connection failed. Check DNS, network access list and database credentials";
  } finally {
    await closeAtlas();
  }
}

export async function checkFirebase(env = process.env, request = fetch) {
  const {
    NEXT_PUBLIC_FIREBASE_API_KEY: key,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: id,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: domain,
    GOOGLE_APPLICATION_CREDENTIALS: path,
  } = env;
  const missing = [
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    "GOOGLE_APPLICATION_CREDENTIALS",
  ].filter((k) => !env[k]?.trim());
  if (missing.length) return "Missing " + missing.join(", ");
  if (
    !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(id) ||
    !/^([a-z0-9-]+\.)+[a-z0-9-]+$/i.test(domain)
  )
    return "Invalid Firebase project ID or auth domain";
  if (domain.endsWith(".firebaseapp.com") && domain !== id + ".firebaseapp.com")
    return "Firebase auth domain belongs to a different project";
  let account;
  try {
    account = JSON.parse(await readFile(path, "utf8"));
    if (account.type !== "service_account" || !account.client_email)
      return "Expected a service-account JSON file";
    if (account.project_id !== id)
      return "Service account and Firebase web app use different projects";
    createPrivateKey(account.private_key);
  } catch {
    return "Admin JSON missing, unreadable or invalid";
  }
  let stage = "Admin authentication";
  try {
    const token = await cert(account).getAccessToken();
    stage = "Google provider check";
    const provider = await request(
      "https://identitytoolkit.googleapis.com/admin/v2/projects/" +
        id +
        "/defaultSupportedIdpConfigs/google.com",
      {
        redirect: "error",
        headers: { Authorization: "Bearer " + token.access_token },
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!provider.ok)
      return (
        "Provider lookup failed (HTTP " +
        provider.status +
        "). Check permissions and Google provider setup"
      );
    if (!(await provider.json()).enabled) return "Google sign-in is disabled";
    stage = "Firebase web app check";
    const web = await request(
      "https://identitytoolkit.googleapis.com/v1/projects?key=" +
        encodeURIComponent(key),
      {
        redirect: "error",
        headers: { Referer: "http://localhost:3000/" },
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!web.ok)
      return (
        "Web configuration lookup failed (HTTP " +
        web.status +
        "). Check API key restrictions"
      );
    const cfg = await web.json();
    if (cfg.projectId !== id)
      return "Web API key and admin project do not match";
    const absent = ["localhost", "127.0.0.1"].filter(
      (host) => !cfg.authorizedDomains?.includes(host),
    );
    if (absent.length) return "Missing authorized domains " + absent.join(", ");
    return "OK";
  } catch {
    return stage + " failed. Check credentials and connectivity";
  }
}
