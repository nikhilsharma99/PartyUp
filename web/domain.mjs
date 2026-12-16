export const ladders = {
  Valorant:
    "Iron Bronze Silver Gold Platinum Diamond Ascendant Immortal Radiant",
  "Counter-Strike 2": "Silver GoldNova MasterGuardian Eagle Supreme Global",
  "Rocket League":
    "Bronze Silver Gold Platinum Diamond Champion GrandChampion SSL",
  "EA FC": "Div10 Div9 Div8 Div7 Div6 Div5 Div4 Div3 Div2 Div1 Elite",
  Fortnite: "Bronze Silver Gold Platinum Diamond Elite Champion Unreal",
  "League of Legends":
    "Iron Bronze Silver Gold Platinum Emerald Diamond Master Grandmaster Challenger",
};
export const games = Object.keys(ladders);
export const ranks = (g) => ladders[g]?.split(" ") || [];
export function match(a, b) {
  let score = 0,
    reasons = [];
  function add(n, r) {
    score += n;
    reasons.push(r);
  }
  let shared = Object.keys(a.games || {}).filter(
    (g) => games.includes(g) && Object.hasOwn(b.games || {}, g),
  );
  if (shared.length) {
    add(30, shared.join(", "));
    let gap = Math.min(
      ...shared.map((g) => {
        let l = ranks(g),
          x = l.indexOf(a.games[g]),
          y = l.indexOf(b.games[g]);
        return Math.min(x, y) < 0 ? Infinity : Math.abs(x - y);
      }),
    );
    if (gap <= 1) add(gap ? 15 : 25, gap ? "Adjacent rank" : "Same rank");
  }
  if (a.region && a.region === b.region) add(20, a.region);
  if (a.languages?.some((l) => l && b.languages?.includes(l)))
    add(15, "Language");
  if (a.style && a.style === b.style) add(10, a.style);
  return { score, reasons };
}
export const fields = {
  region: ["Europe", "Asia", "Americas"],
  style: ["Competitive", "Casual"],
  platform: ["PC", "Xbox", "PlayStation"],
  language: ["English", "German", "Spanish", "French"],
};
export function check(ok, message = "Invalid input", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
export function seed() {
  let users =
    "Nova Kairo Luna Echo Pixel Sora Frost Astra Viper Byte Orion Milo Juno Blaze Finn Vega Axel Lyra Remi Sage Rune Kai Lux Piper"
      .split(" ")
      .map((name, i) => {
        let g = games[i % 6],
          h = games[(i + 2) % 6];
        return {
          id: String(i),
          name,
          bio: [
            "Late night queues and calm comms.",
            "Always up for a rematch.",
            "Team player looking for a regular squad.",
          ][i % 3],
          games: { [g]: ranks(g)[3 + (i % 2)], [h]: ranks(h)[3] },
          region: fields.region[Math.floor(i / 8)],
          platform: fields.platform[Math.floor(i / 5) % 3],
          style: fields.style[i % 2],
          languages: ["English", fields.language[1 + (i % 3)]],
          mic: i % 4 !== 3,
          online: i % 3 !== 2,
        };
      });
  return {
    users,
    parties: users.slice(1, 17).map((u, i) => {
      let game = Object.keys(u.games)[0];
      return {
        id: u.id,
        game,
        rank: u.games[game],
        host: u.id,
        members: [u.id, String(i + 2)],
        capacity: i === 14 ? 2 : 3 + (i % 3),
        expires: Date.now() + (i === 15 ? -1 : 2 + i) * 3600000,
        region: u.region,
        language: "English",
        style: u.style,
        platform: u.platform,
        mic: u.mic,
      };
    }),
  };
}
export function update(db, id, action, p) {
  let u = db.users.find((x) => x.id === id);
  check(u, "Sign in", 401);
  check(p && typeof p === "object");
  if (["profile", "create"].includes(action)) {
    for (let key of ["region", "style", "platform"])
      check(fields[key].includes(p[key]));
    check(typeof p.mic === "boolean");
    let { region, style, platform, mic } = p,
      base = { region, style, platform, mic };
    if (action === "profile") {
      let { name, bio, games: preferences, languages, online } = p;
      check(
        typeof name === "string" &&
          name.trim() &&
          name.length <= 24 &&
          typeof bio === "string" &&
          bio.length <= 180 &&
          typeof online === "boolean",
      );
      check(
        Array.isArray(languages) &&
          languages.length &&
          languages.length <= 4 &&
          languages.every((l) => fields.language.includes(l)),
      );
      check(
        preferences &&
          Object.keys(preferences).length &&
          Object.entries(preferences).every(
            ([g, r]) => games.includes(g) && ranks(g).includes(r),
          ),
      );
      Object.assign(u, base, {
        name: name.trim(),
        bio,
        games: preferences,
        languages,
        online,
      });
      return;
    }
    let { game, rank, language, capacity, hours } = p;
    check(
      games.includes(game) &&
        ranks(game).includes(rank) &&
        fields.language.includes(language),
    );
    check(
      Number.isInteger(capacity) &&
        capacity >= 2 &&
        capacity <= 10 &&
        Number.isInteger(hours) &&
        hours >= 1 &&
        hours <= 24,
    );
    db.parties.unshift({
      ...base,
      id: crypto.randomUUID(),
      game,
      rank,
      language,
      capacity,
      host: id,
      members: [id],
      expires: Date.now() + hours * 3600000,
    });
    return;
  }
  let t = db.parties.find((x) => x.id === p.id);
  check(t, "Party not found", 404);
  if (action === "join") {
    check(t.expires > Date.now(), "Party expired", 409);
    check(!t.members.includes(id), "Already joined", 409);
    check(t.members.length < t.capacity, "Party full", 409);
    t.members.push(id);
  } else if (action === "leave") {
    check(
      t.host !== id && t.members.includes(id),
      "Host must delete the party",
    );
    t.members = t.members.filter((x) => x !== id);
  } else if (action === "delete") {
    check(t.host === id, "Host only", 403);
    db.parties = db.parties.filter((x) => x !== t);
  } else check(false);
}
