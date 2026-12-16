"use client";
import { useEffect, useState } from "react";
import {
  LayoutGrid,
  Users,
  Compass,
  UserRound,
  LogOut,
  Plus,
  Search,
  SlidersHorizontal,
  Mic,
  MicOff,
  Clock3,
  ArrowUpRight,
} from "lucide-react";
import { games, ranks, fields } from "../domain.mjs";
const tabs = ["Dashboard", "Party finder", "Players", "Profile"];

function art(game) {
  return {
    backgroundImage: "url(/art/g" + Math.max(0, games.indexOf(game)) + ".webp)",
  };
}
function Badge({ game }) {
  return <i aria-hidden className="badge" style={art(game)} />;
}
function avatar(u) {
  return (
    <b
      className="avatar"
      aria-hidden
      style={{
        backgroundImage:
          "url(/art/a" +
          ((Number(u.id) || parseInt(String(u.id).slice(1, 7), 16)) % 25 || 0) +
          ".webp)",
      }}
    >
      <span className="sr-only">{u.name.slice(0, 2).toUpperCase()}</span>
      {u.online && <em />}
    </b>
  );
}
function Score({ u, detailed }) {
  let r = u.reasons || [],
    weights = [30, 25, 20, 15, 10],
    labels = ["Game", "Rank", "Region", "Language", "Style"];
  let points = [
    games.some((g) => r.some((x) => x.split(", ").includes(g))) ? 30 : 0,
    r.includes("Same rank") ? 25 : r.includes("Adjacent rank") ? 15 : 0,
    r.includes(u.region) ? 20 : 0,
    r.includes("Language") ? 15 : 0,
    r.includes(u.style) ? 10 : 0,
  ];
  let explanation = labels
    .map((l, i) => l + " " + points[i] + "/" + weights[i])
    .join(" · ");
  return (
    <span className="score" title={explanation}>
      <strong>{u.score}%</strong>
      <span className="meter" role="img" aria-label={explanation}>
        {weights.map((w, i) => (
          <i key={i} style={{ flex: w }}>
            <b style={{ width: (100 * points[i]) / w + "%" }} />
          </i>
        ))}
      </span>
      {detailed && <small>{explanation}</small>}
    </span>
  );
}
export function Player({ u, onClick, featured = false }) {
  const g = Object.keys(u.games)[0];
  return (
    <button
      className={"player " + (featured ? "featured" : "")}
      onClick={onClick}
    >
      {featured && <span className="cover" style={art(g)} />}
      <span className="identity">
        {avatar(u)}
        <span className="grow">
          <b>{u.name}</b>
          <small>
            {u.online ? "Online" : "Offline"} · {u.region}
          </small>
        </span>
        <Score u={u} />
      </span>
      <span className="rank">
        {g ? g + " · " + u.games[g] : "No rank listed"}
      </span>
      <small>{[u.platform, u.style, ...u.languages].join(" · ")}</small>
    </button>
  );
}
async function api(action, p) {
  let r = await fetch(
    "/api/" + action,
    p
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(p),
        }
      : {},
  );
  let data = await r.json();
  if (!r.ok) throw Object.assign(Error(data.error), { status: r.status });
  return data;
}
const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
async function google() {
  const { initializeApp } = await import("firebase/app");
  const {
    getAuth,
    signInWithPopup,
    GoogleAuthProvider,
    inMemoryPersistence,
    setPersistence,
  } = await import("firebase/auth");
  const auth = getAuth(
    initializeApp({
      apiKey: key,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    }),
  );
  await setPersistence(auth, inMemoryPersistence);
  let { user } = await signInWithPopup(auth, new GoogleAuthProvider());
  return { token: await user.getIdToken() };
}
export default function Home({ signedIn, demo, googleReady }) {
  let [data, set] = useState(signedIn ? undefined : null),
    [tab, T] = useState(0),
    [filters, F] = useState({}),
    [open, O] = useState(false),
    [modal, M] = useState(null),
    [draft, D] = useState({}),
    [busy, B] = useState(false),
    [notice, N] = useState(""),
    [now, time] = useState(0);
  async function run(action, p) {
    B(true);
    try {
      let result = await api(action, action === "google" ? await google() : p);
      if (action === "logout") {
        M(null);
        set(null);
        T(0);
        F({});
        return;
      }
      if (result.token) result = await api("dashboard");
      set(result);
      time(Date.now());
      M(null);
      if (p && !result.token && action !== "demo" && action !== "google") {
        N(
          {
            create: "Party published",
            join: "Party joined",
            leave: "You left the party",
            delete: "Party deleted",
            profile: "Profile saved",
          }[action],
        );
        if (action === "create") {
          T(1);
          F({});
        }
      }
    } catch (e) {
      if (action === "google" && e.code) {
        N(
          {
            "auth/popup-closed-by-user": "Google sign-in canceled",
            "auth/popup-blocked": "Allow pop-ups to sign in with Google",
            "auth/unauthorized-domain":
              "This domain is not authorized in Firebase",
          }[e.code] ||
            "Google sign-in failed. Check Firebase settings and try again.",
        );
        return;
      }
      if (e.status === 401 || action === "dashboard") set(null);
      if (!(action === "dashboard" && e.status === 401))
        N(
          e.message === "Failed to fetch"
            ? "Connection lost. Check your network and try again."
            : e.message,
        );
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    if (signedIn) void run("dashboard");
    let tick = setInterval(() => time(Date.now()), 15000);
    return () => clearInterval(tick);
  }, [signedIn]);
  useEffect(() => {
    if (!data || tab > 1 || modal) return;
    let active = true;
    let pending = false;
    async function refresh() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const latest = await api("dashboard");
        // Preserve a newer snapshot from a local mutation.
        if (active) set((current) => (current === data ? latest : current));
      } catch (error) {
        if (active && error.status === 401) {
          set((current) => (current === data ? null : current));
          N("Session expired. Please sign in again.");
        }
      } finally {
        pending = false;
      }
    }
    const timer = setInterval(refresh, 10000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [data, tab, modal]);
  useEffect(() => {
    if (!notice) return;
    let t = setTimeout(() => N(""), 3500);
    return () => clearTimeout(t);
  }, [notice]);
  let brand = (
      <h1>
        <svg viewBox="0 0 40 36" aria-hidden="true">
          <path
            fill="currentColor"
            d="M1 17 20 1l19 16-6 6L20 12 7 23zm7 10 12-10 12 10-6 6-6-5-6 5z"
          />
        </svg>
        PartyUp
      </h1>
    ),
    toast = notice && <output role="status">{notice}</output>;
  if (data === undefined)
    return (
      <main className="loading" role="status">
        Finding teammates…
        <div />
        <div />
        <div />
      </main>
    );
  if (!data)
    return (
      <main className="login">
        {toast}
        <section>
          {brand}
          <div className="lineup">
            {[4, 2, 6].map((id) => (
              <i
                key={id}
                style={{ backgroundImage: "url(/art/a" + id + ".webp)" }}
              />
            ))}
          </div>
          <h2>Find your squad</h2>
          <p>Meet players who share your games, rank and playstyle.</p>
          {demo && (
            <button
              disabled={busy}
              className="primary"
              onClick={() => run("demo", {})}
            >
              {busy ? "Signing in…" : "Demo login"} <ArrowUpRight />
            </button>
          )}
          {!demo && !googleReady && (
            <p>Sign-in unavailable. Configure Google authentication.</p>
          )}
          {googleReady && key && (
            <button onClick={() => run("google", {})}>
              Continue with Google
            </button>
          )}
        </section>
      </main>
    );
  let { me, players } = data,
    parties = data.parties.filter((x) => x.expires > now),
    users = [me, ...players],
    user = (id) => users.find((u) => u.id === id);
  function go(i, f = {}) {
    T(i);
    F(f);
    O(false);
    D(me);
    window.scrollTo(0, 0);
  }
  function create() {
    D({
      ...me,
      game: games[0],
      rank: ranks(games[0])[3],
      language: me.languages[0] || "English",
      hours: 2,
      capacity: 5,
    });
    M("Create party");
  }
  let editing = tab === 3 && !modal;
  function select(k, list, filter = false) {
    let obj = filter ? filters : draft;
    return (
      <label key={k}>
        {{ slots: "Minimum slots", style: "Playstyle", mic: "Mic required" }[
          k
        ] || k}
        <select
          aria-label={k}
          value={obj[k] ?? ""}
          onChange={(e) => {
            let v = e.target.value,
              next = { ...obj, [k]: v };
            if (k === "game") next.rank = filter ? "" : ranks(v)[0];
            if (filter) F(next);
            else D(next);
          }}
        >
          {filter && <option value="">All</option>}
          {list.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
  }
  function form(profile) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (
            profile &&
            (!draft.languages.length || !Object.keys(draft.games).length)
          ) {
            N("Choose at least one language and one game rank");
            return;
          }
          run(profile ? "profile" : "create", draft);
        }}
      >
        {profile ? (
          <>
            <label>
              Username
              <input
                required
                maxLength={24}
                value={draft.name}
                onChange={(e) => D({ ...draft, name: e.target.value })}
              />
            </label>
            <label className="bio">
              Bio
              <textarea
                rows={2}
                maxLength={180}
                value={draft.bio}
                onChange={(e) => D({ ...draft, bio: e.target.value })}
              />
            </label>
            <h4>Games and ranks</h4>
            {games.map((g) => (
              <label key={g}>
                {g}
                <select
                  value={draft.games[g] || ""}
                  onChange={(e) => {
                    let prefs = { ...draft.games };
                    if (e.target.value) prefs[g] = e.target.value;
                    else delete prefs[g];
                    D({ ...draft, games: prefs });
                  }}
                >
                  <option value="">Unplayed</option>
                  {ranks(g).map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
            ))}
            <h4>Languages</h4>
            {fields.language.map((l) => (
              <label key={l}>
                <input
                  type="checkbox"
                  checked={draft.languages.includes(l)}
                  onChange={(e) =>
                    D({
                      ...draft,
                      languages: e.target.checked
                        ? [...draft.languages, l]
                        : draft.languages.filter((x) => x !== l),
                    })
                  }
                />{" "}
                {l}
              </label>
            ))}
          </>
        ) : (
          <>
            {select("game", games)}
            {select("rank", ranks(draft.game))}
            {select("language", fields.language)}
            {["capacity", "hours"].map((k) => (
              <label className={k === "hours" ? "duration" : ""} key={k}>
                {k === "hours" ? "Duration (hours)" : "Capacity"}
                <input
                  type="number"
                  required
                  min={k === "hours" ? 1 : 2}
                  max={k === "hours" ? 24 : 10}
                  value={draft[k] || ""}
                  onChange={(e) => D({ ...draft, [k]: +e.target.value })}
                />
              </label>
            ))}
          </>
        )}
        <h4>Preferences</h4>
        {["region", "style", "platform"].map((k) => select(k, fields[k]))}
        {(profile ? ["mic", "online"] : ["mic"]).map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={draft[k]}
              onChange={(e) => D({ ...draft, [k]: e.target.checked })}
            />{" "}
            {profile ? k : "Mic required"}
          </label>
        ))}
        <div className="formAction">
          <button className="primary" disabled={busy}>
            {profile ? "Save profile" : "Publish party"}
          </button>
        </div>
      </form>
    );
  }
  let options = {
    game: games,
    rank: filters.game
      ? ranks(filters.game)
      : [...new Set(games.flatMap(ranks))],
    ...fields,
    mic: ["Yes", "No"],
    slots: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  };
  let results = parties.filter((x) =>
    Object.entries(filters).every(
      ([k, v]) =>
        !v ||
        (k === "query"
          ? [x.game, user(x.host).name, x.rank]
              .join(" ")
              .toLowerCase()
              .includes(v.toLowerCase())
          : k === "slots"
            ? x.capacity - x.members.length >= +v
            : k === "mic"
              ? x.mic === (v === "Yes")
              : x[k] === v),
    ),
  );
  function details(u) {
    M(u);
  }
  function card(x) {
    let mine = x.host === me.id,
      joined = x.members.includes(me.id),
      full = x.members.length === x.capacity;
    return (
      <article key={x.id}>
        <Badge game={x.game} />
        <div className="game">
          <h4>{x.game}</h4>
          <small>
            {x.rank} · {x.platform}
          </small>
        </div>
        <div className="meta">
          <span>{x.style}</span>
          <small>
            {x.region} · {x.language}
          </small>
        </div>
        <div className="host">
          <span>{user(x.host).name}</span>
          <small>
            {x.mic ? (
              <Mic aria-label="Mic required" />
            ) : (
              <MicOff aria-label="Mic optional" />
            )}
            <Clock3 />
            {Math.ceil((x.expires - now) / 60000)}m
          </small>
        </div>
        <footer>
          <button aria-label={"Members of " + x.game} onClick={() => M(x)}>
            {x.members.slice(0, 3).map((id) => (
              <span key={id}>{avatar(user(id))}</span>
            ))}
            {x.members.length}/{x.capacity}
          </button>
          <button
            disabled={busy || (full && !joined)}
            className={joined ? "" : "join"}
            onClick={() =>
              run(mine ? "delete" : joined ? "leave" : "join", { id: x.id })
            }
          >
            {mine ? "Delete" : joined ? "Leave" : full ? "Full" : "Join party"}
          </button>
        </footer>
      </article>
    );
  }
  const createButton = (
    <button className="primary" onClick={create}>
      <Plus />
      Create party
    </button>
  );
  const popular = games
    .map((g) => [g, parties.filter((x) => x.game === g).length])
    .sort((a, b) => b[1] - a[1]);
  const activeFilters = Object.entries(filters).filter(
    ([k, v]) => v && k !== "query",
  );
  const list =
    tab === 2
      ? players.filter((u) =>
          [u.name, ...Object.keys(u.games), ...u.languages, u.region, u.style]
            .join(" ")
            .toLowerCase()
            .includes((filters.query || "").toLowerCase()),
        )
      : players.slice(0, 3);
  const matches = (
    <section>
      <div className="sectionTitle">
        <h2>{tab === 2 ? "Find teammates" : "Top matches"}</h2>
        {tab !== 2 && (
          <button className="link" onClick={() => go(2)}>
            All players <ArrowUpRight />
          </button>
        )}
      </div>
      {tab === 2 && (
        <div className="search">
          <Search />
          <input
            aria-label="Find players"
            placeholder="Search players, games or languages"
            value={filters.query || ""}
            onChange={(e) => F({ query: e.target.value })}
          />
        </div>
      )}
      <div className="matches">
        {list.map((u) => (
          <Player
            key={u.id}
            u={u}
            featured={tab === 0}
            onClick={() => details(u)}
          />
        ))}
      </div>
      {!list.length && (
        <button onClick={() => F({})}>No players found · Clear search</button>
      )}
    </section>
  );
  return (
    <>
      {!modal && toast}
      <aside>
        {brand}
        <nav>
          {tabs.map((t, i) => {
            let Icon = [LayoutGrid, Compass, Users, UserRound][i];
            return (
              <button
                key={t}
                aria-label={t}
                aria-current={tab === i ? "page" : undefined}
                onClick={() => go(i)}
              >
                <Icon />
                <span>{t}</span>
              </button>
            );
          })}
        </nav>
        <div className="popular">
          <h4>Popular games</h4>
          {popular.map(([g, n]) => (
            <button key={g} onClick={() => go(1, { game: g })}>
              <Badge game={g} />
              {g}
              <small>{n}</small>
            </button>
          ))}
        </div>
        <button
          className="logout"
          aria-label="Sign out"
          onClick={() => run("logout", {})}
        >
          <LogOut />
          Sign out
        </button>
      </aside>
      <main>
        <header>
          <i className="mobileMark" aria-label="PartyUp" role="img" />
          <h3>{tabs[tab]}</h3>
          {tab !== 3 && (
            <small>
              {players.filter((u) => u.online).length} online ·{" "}
              {parties.reduce((n, x) => n + x.capacity - x.members.length, 0)}{" "}
              open spots
            </small>
          )}
          <button className="account" onClick={() => go(3)}>
            {avatar(me)}
            {me.name}
          </button>
        </header>
        {tab === 0 && matches}
        {tab < 2 ? (
          <section>
            <div className="sectionTitle">
              <h2>
                Live parties <small>{results.length}</small>
              </h2>
              {createButton}
            </div>
            <div className="search">
              <Search />
              <input
                aria-label="Search"
                placeholder="Search games, hosts or ranks"
                value={filters.query || ""}
                onChange={(e) => F({ ...filters, query: e.target.value })}
              />
              <button
                aria-expanded={open}
                aria-label="Filters"
                onClick={() => O(!open)}
              >
                <SlidersHorizontal />
                Filters {activeFilters.length || ""}
              </button>
            </div>
            {!!activeFilters.length && (
              <div className="chips">
                {activeFilters.map(([k, v]) => (
                  <button
                    key={k}
                    onClick={() =>
                      F({
                        ...filters,
                        [k]: "",
                        ...(k === "game" ? { rank: "" } : {}),
                      })
                    }
                  >
                    {k} · {v} ×
                  </button>
                ))}
              </div>
            )}
            {open && (
              <form className="filters" onSubmit={(e) => e.preventDefault()}>
                <div className="filterHead">
                  <button type="button" onClick={() => F({})}>
                    Reset
                  </button>
                  <button
                    type="button"
                    className="link"
                    onClick={() => O(false)}
                  >
                    Show {results.length} parties
                  </button>
                </div>
                {Object.entries(options).map(([k, v]) => select(k, v, true))}
              </form>
            )}
            <div className="parties">{results.map(card)}</div>
            {!results.length && (
              <button
                className="empty"
                onClick={() => {
                  F({});
                  O(false);
                }}
              >
                No parties found · Clear filters
              </button>
            )}
            <div className="compactGames">
              <h3>Popular games</h3>
              {popular.map(([g, n]) => (
                <button key={g} onClick={() => go(1, { game: g })}>
                  <Badge game={g} />
                  {g} · {n}
                </button>
              ))}
            </div>
          </section>
        ) : tab === 2 ? (
          matches
        ) : (
          editing && (
            <section>
              <div className="profileHead">
                {avatar(me)}
                <div>
                  <h2>{me.name}</h2>
                  <small>
                    {me.region} · {me.platform}
                  </small>
                </div>
              </div>
              {form(true)}
            </section>
          )
        )}
        {modal && (
          <dialog
            aria-label={
              typeof modal === "string" ? modal : modal.name || modal.game
            }
            ref={(el) => {
              if (el && !el.open) el.showModal();
            }}
            onCancel={() => M(null)}
          >
            {toast}
            <header>
              <h3>
                {typeof modal === "string" ? modal : modal.name || modal.game}
              </h3>
              <button onClick={() => M(null)}>Close</button>
            </header>
            {typeof modal === "string" ? (
              form(false)
            ) : modal.members ? (
              modal.members.map((id) => (
                <button key={id} onClick={() => details(user(id))}>
                  {avatar(user(id))}
                  {user(id).name}
                </button>
              ))
            ) : (
              <>
                <div className="profileHead">
                  {avatar(modal)}
                  {modal.reasons && <Score u={modal} detailed />}
                </div>
                {modal.reasons && (
                  <p>
                    Shared highlights ·{" "}
                    {modal.reasons.join(" · ") || "None yet"}
                  </p>
                )}
                <p>{modal.bio}</p>
                <p>
                  {[
                    modal.region,
                    ...modal.languages,
                    modal.platform,
                    modal.style,
                    modal.mic ? "Mic" : "No mic",
                    modal.online ? "Online" : "Offline",
                  ].join(" · ")}
                </p>
                {Object.entries(modal.games).map(([g, r]) => (
                  <p className="gameLine" key={g}>
                    <Badge game={g} />
                    {g} · {r}
                  </p>
                ))}
                <h4>Current parties</h4>
                {parties.some((x) => x.members.includes(modal.id)) ? (
                  parties.filter((x) => x.members.includes(modal.id)).map(card)
                ) : (
                  <p>No current parties</p>
                )}
              </>
            )}
          </dialog>
        )}
      </main>
    </>
  );
}
