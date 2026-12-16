# PartyUp

PartyUp helps multiplayer gamers find compatible teammates and join a party before the last spot fills. Compare players across six games, see why a match scored well, and join a session from the player’s profile.

**Try it locally with no account, cloud database or API keys.** The Next.js app and Flutter Web companion share a Node.js API and a persistent SQLite database.

![Desktop lobby showing three recommended teammates and available parties](docs/1440.png)

## Run the demo

Install **Node.js 24.14 or newer in the 24.x series** and npm. From the repository root run

```sh
cd web
npm ci
npm run seed
npm run dev -- -H 127.0.0.1
```

Open [PartyUp on localhost](http://127.0.0.1:3000) and select **Demo login** to play as Nova.

1. Open Luna’s profile in Top matches and inspect the five scoring factors.
2. Select an open party, join it and check the roster. Leave to release your spot.
3. Filter Party finder by game, region or microphone requirement. Create your own party to choose its capacity and duration.
4. Change your ranks or preferred languages under Profile and compare the recommendations.

The first run seeds 24 fictional players and 16 parties, including full and expired sessions. Seeding preserves existing data. Parties expire in real time. For a fresh demo, set a new DB_FILE filename in web/.env.local and restart the server.

## Mobile layouts

| Responsive web lobby | Flutter Web companion |
| --- | --- |
| <img src="docs/390.png" alt="Mobile browser showing top matches and party finder" width="300"> | <img src="docs/flutter-390.png" alt="Flutter home screen with player scores and join controls" width="300"> |

## Features

- Search by player, game or language. Compare ranks, playstyles, platforms and availability.
- Filter parties by game, rank, region, language, playstyle, platform, microphone requirement and minimum free slots.
- Create, join, leave and delete hosted parties. The server checks authorization, duplicate membership, expiration and capacity.
- Browse Valorant, Counter-Strike 2, Rocket League, EA FC, Fortnite and League of Legends.
- Use keyboard navigation, reduced motion and responsive controls. Web party lists refresh every ten seconds while visible.

## Architecture

| Layer | Implementation |
| --- | --- |
| Web | Next.js App Router, React, JavaScript, Tailwind CSS and Lucide |
| Companion | Flutter and Dart with an HTTP client |
| API | Node.js Route Handlers, JSON requests and server-side validation |
| Storage | Built-in Node SQLite by default, optional MongoDB Atlas through Mongoose |
| Identity | Local demo sessions, optional Firebase Google sign-in and Admin SDK verification |
| Quality | Vitest, React Testing Library, Playwright, Flutter tests and GitHub Actions |

Both clients call the same API. The route resolves the session and passes mutations to [domain rules](web/domain.mjs) inside the [storage adapter](web/store.mjs). SQLite takes the write lock before reading capacity. The Atlas adapter checks a revision number and retries conflicting writes. The HTTP concurrency test races two clients for one slot and expects one success and one conflict.

[API and schema](docs/ENGINEERING.md) · [Design decisions and art credits](docs/DESIGN.md)

## How matching works

The API excludes the signed-in player and sorts remaining profiles by descending score. Missing information earns zero points for that factor.

| Factor | Points |
| --- | ---: |
| At least one shared game | 30 |
| Closest rank across shared games | 25 for equal tiers, 15 for adjacent tiers, otherwise 0 |
| Same region | 20 |
| At least one shared language | 15 |
| Same playstyle | 10 |

Each game has its own ordered rank ladder. Two players who share a game, have adjacent ranks, share a region and language, and prefer different playstyles score **80/100**. The segmented bar shows how each factor contributed. The score measures preference overlap.

## Flutter companion

Use Flutter 3.50.3. After installing web dependencies, run these commands from the repository root.

```sh
cd mobile
flutter pub get
flutter analyze
flutter test
flutter build web --base-href /companion/ --no-web-resources-cdn
cd ../web
node companion.mjs
npm run dev -- -H 127.0.0.1
```

Stop any earlier dev server before restarting. Open the [companion](http://127.0.0.1:3000/companion/index.html). Serving both clients from one origin lets Flutter use the same API without a separate proxy.

## Automated checks

From web, after copying the Flutter build, run

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
```

| Local verification | Passed |
| --- | ---: |
| Vitest and React Testing Library | 14 |
| Flutter widget tests | 4 |
| Playwright API and browser tests | 13 |
| **Total** | **31** |

The browser suite uses an isolated SQLite file and a production server on port 3226. It covers session handling, concurrent joins, network recovery, keyboard interaction and layouts at 390, 820 and 1440 pixels. Three companion tests require the Flutter build. The [CI workflow](.github/workflows/check.yml) builds both clients before browser testing.

## Optional services and limitations

- [Configuration guide](docs/SETUP.md) covers Atlas and Firebase Google sign-in. Copy web/.env.example to web/.env.local only when configuring services. Keep service-account files outside the repository.
- **Atlas and Firebase have not been verified against live services.** Automated Google profile tests mock identity verification. The companion uses demo login.
- Demo identities are shared. Keep the demo on loopback. Presence is user controlled. Native mobile builds have not been tested.
- The storage model keeps a single world snapshot. A larger deployment would need separate indexed records, pagination and session cleanup. Further work includes live presence, abuse controls and native authentication.
