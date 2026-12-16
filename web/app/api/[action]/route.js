import { transact } from "../../../store.mjs";
import { check, update, match } from "../../../domain.mjs";
import { NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
const hash = (t) => createHash("sha256").update(t).digest("hex");
async function handle(req, { params }) {
  try {
    const { action } = await params;
    const post = req.method === "POST";
    check(post ? action !== "dashboard" : action === "dashboard");
    if (post)
      check(
        req.headers.get("content-type")?.split(";")[0] === "application/json" &&
          (!req.headers.get("origin") ||
            new URL(req.headers.get("origin")).host ===
              req.headers.get("host")),
      );
    let p = post ? await req.json() : {};
    let token =
      req.headers.get("authorization")?.replace(/^Bearer /, "") ||
      req.cookies.get("party")?.value ||
      "";
    let login = ["demo", "google"].includes(action),
      id;
    if (login) {
      token = randomBytes(32).toString("hex");
      if (action === "demo") {
        check(process.env.DISABLE_DEMO !== "true", "Demo disabled", 403);
        id = p?.id ?? "0";
        check(typeof id === "string" && /^(\d|1\d|2[0-3])$/.test(id));
      } else {
        check(
          typeof p?.token === "string" &&
            p.token.length > 0 &&
            p.token.length < 16384,
          "Invalid login",
          401,
        );
        const { getApps, initializeApp } = await import("firebase-admin/app");
        const { getAuth } = await import("firebase-admin/auth");
        if (!getApps().length) {
          check(
            process.env.GOOGLE_APPLICATION_CREDENTIALS &&
              process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
            "Google login unavailable",
            503,
          );
          initializeApp({
            projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
          });
        }
        const claims = await getAuth()
          .verifyIdToken(p.token)
          .catch(() => null);
        check(
          claims?.firebase?.sign_in_provider === "google.com",
          "Invalid login",
          401,
        );
        id = "g" + hash(claims.uid);
      }
    }
    let result = await transact((db) => {
      db.sessions ??= {};
      let key = hash(token);
      if (login) {
        if (!db.users.some((x) => x.id === id))
          db.users.push({
            ...db.users[0],
            id,
            name: "Player " + id.slice(1, 6),
            bio: "",
            games: {},
            languages: [],
          });
        for (let k in db.sessions)
          if (db.sessions[k].until < Date.now()) delete db.sessions[k];
        db.sessions[key] = { id, until: Date.now() + 86400000 };
        return { token };
      }
      if (action === "logout") {
        delete db.sessions[key];
        return {};
      }
      let s = db.sessions[key];
      check(s?.until > Date.now(), "Sign in again", 401);
      if (post) update(db, s.id, action, p);
      let me = db.users.find((x) => x.id === s.id);
      return {
        me,
        players: db.users
          .filter((x) => x !== me)
          .map((x) => ({ ...x, ...match(me, x) }))
          .sort((a, b) => b.score - a.score),
        parties: db.parties.filter((x) => x.expires > Date.now()),
      };
    }, post);
    let res = NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
    if (login || action === "logout")
      res.cookies.set("party", login ? token : "", {
        httpOnly: true,
        sameSite: "strict",
        secure: req.nextUrl.protocol === "https:",
        path: "/",
        maxAge: login ? 86400 : 0,
      });
    return res;
  } catch (e) {
    let status = e.status || (e instanceof SyntaxError ? 400 : 500);
    return NextResponse.json(
      {
        error: e.status
          ? e.message
          : status === 400
            ? "Invalid JSON"
            : "Server error",
      },
      { status },
    );
  }
}
export { handle as GET, handle as POST };
