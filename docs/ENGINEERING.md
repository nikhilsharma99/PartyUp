# Architecture

The Next.js layout loads Tailwind and custom styles. The client page owns the selected tab, filters, editor draft, dialog and dashboard snapshot. Filters are local and combine with AND. Remaining time updates every 15 seconds. The Flutter client uses HTTP and renders the same ordered results.

The Node route in web/app/api/[action]/route.js handles session lookup, JSON requests and error responses. Domain rules in domain.mjs operate on plain objects. store.mjs runs them inside a SQLite transaction or retries a MongoDB revision conflict. The mutation response replaces the client's snapshot. Party lists refresh on a ten-second timer and on tab return. Background responses apply only if the previous snapshot is still current. Polling pauses while hidden, in a dialog or editing a profile. Failed background reads retain the last successful data. A failed operation leaves persisted state unchanged.

## Schema

SQLite stores one world row with integer id 1 and a JSON text column. MongoDB stores one World document with string _id partyup, numeric rev and data containing the same objects. This design makes a demo easy to reproduce but every write contends on one record and MongoDB document size is limited.

- users[] holds id, name, bio, region, platform, style, languages[], games mapping titles to tiers, mic and online booleans. Profile IDs select illustrations from a local set of 25 portraits.
- parties[] holds id, host user ID, unique members[] including host, capacity, expires in epoch milliseconds, game, rank, region, language, style, platform and mic requirement. A host deletes instead of leaving. The service displays preferences without enforcing skill or microphone eligibility.
- sessions maps hashed random tokens to user id and until in epoch milliseconds. Sessions expire after 24 hours. Logins prune old sessions. Expired parties remain stored and cannot accept members.

## API

Send application/json for POST. Use the party cookie or Authorization Bearer token. Web sessions use an HttpOnly SameSite Strict cookie. Native clients retain the login response token in memory. All paths start with /api/.

| Method and path | Request | Result |
| --- | --- | --- |
| POST demo | {} or id string 0 through 23 | token |
| POST google | token containing Firebase ID token | token for local session |
| GET dashboard | none | me, players with score and reasons, unexpired parties |
| POST profile | full user fields excluding id | updated dashboard |
| POST create | game, rank, region, language, style, platform, mic boolean, capacity 2–10, hours 1–24 | updated dashboard |
| POST join, leave or delete | id of party | updated dashboard |
| POST logout | {} | empty object |

Example POST create body

```json
{"game":"Valorant","rank":"Gold","region":"Europe","language":"English","style":"Competitive","platform":"PC","mic":true,"capacity":5,"hours":2}
```

Errors contain an error string. Status 400 indicates validation, 401 missing or expired authentication, 403 forbidden, 404 unknown party, 409 membership conflict, 503 retry exhaustion and 500 unexpected server error.

## Testing

Vitest exercises scoring boundaries and invalid membership. React Testing Library clicks a player card. Playwright starts a production server on loopback port 3226 with a timestamped QA database. It tests profile persistence, simultaneous HTTP joins, host permissions, filters, member dialogs, logout and the full workflow at 1440, 820 and 390 CSS pixels. The server checks whether a session cookie exists before the client requests a dashboard. Screenshots refresh the dashboard previews in docs and full-size screens in after. QA databases stay ignored. This is Chromium coverage only. Mocked Firebase token verification covers profile creation and repeat login. Flutter widget tests exercise three widths and the Chrome tests cover the release build against the server. Live Firebase, Atlas and hosted CI remain unverified.
