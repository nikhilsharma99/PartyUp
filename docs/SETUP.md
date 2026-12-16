# PartyUp setup

Use Node 24.14+, Flutter 3.50.3 and Google Chrome. The tested targets are Next.js and Flutter Web. No Android or local MongoDB installation is required.

## Backend and Atlas

In web run npm ci. Copy .env.example to .env.local only if the latter does not already exist. In MongoDB Atlas select a dedicated development cluster and create a database user with readWrite on the partyup database. Allow the current development machine's IP in Atlas Network Access. The example below shows the host and database only. Copy the Node.js SRV URI from Connect, URL-encode special characters in credentials and include the database name before the question mark.

```dotenv
MONGODB_URI=mongodb+srv://CLUSTER.mongodb.net/partyup?retryWrites=true&w=majority
```

Never use a NEXT_PUBLIC_ variable for the database URI. Never add it to Flutter or commit .env.local. Restart Next after changing environment settings. The Node scripts read .env.local and existing shell variables take priority.

```sh
npm run atlas:check
npm run seed
npm run dev -- -H 127.0.0.1
```

The check pings Atlas without printing the URI. Seed initializes the World document only if missing. A configured database failure does not silently redirect writes to SQLite. With an absent or empty URI the backend uses SQLite for offline demos. Atlas and SQLite hold independent datasets. The test suite always uses isolated SQLite for HTTP workflows.

Open http://127.0.0.1:3000 and choose Demo login. Sessions expire after 24 hours. Demo accounts are shared and unsuitable for public hosting.

## Google login and connection checks

1. Enable Google under Firebase Authentication > Sign-in method. In Authentication > Settings > Authorized domains add localhost and 127.0.0.1 for this development project.
2. In Firebase Project settings > General > Your apps, copy apiKey, projectId and authDomain from the web app into NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_PROJECT_ID and NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN.
3. Save the Admin SDK service-account JSON from Project settings > Service accounts in a private folder outside the repository. Set GOOGLE_APPLICATION_CREDENTIALS in web/.env.local to the absolute path with forward slashes. Never paste the JSON into the client or commit it.
4. From web run npm run integrations:check. The command performs a database ping and read, requests an Admin access token and checks the Google provider and public Firebase project configuration. A permission error for provider inspection may require project administrator assistance. The command never prints credentials.
5. Restart the dev server or rebuild Next after changing public values. Click Continue with Google, complete the account chooser, save a profile, sign out and sign in again to check persistence. Test with a dedicated development database. The automated test suite uses isolated SQLite and a mock identity for Google account creation.
6. If the Google button is missing, verify all four Firebase settings are populated. If the popup is blocked, allow popups for this local site. Check that the selected Firebase project owns both the web app and the service account.

## Flutter in Chrome

From the repository root in PowerShell, with Flutter and Node on PATH, run the following before starting Next. If the server is already running, restart after copying the companion.

```powershell
Set-Location mobile
flutter pub get
flutter analyze
flutter test
flutter build web --base-href /companion/ --no-web-resources-cdn
Set-Location ../web
node companion.mjs
npm run dev -- -H 127.0.0.1
```

Open http://127.0.0.1:3000/companion/index.html in Chrome. The Flutter build uses the same server origin and /api routes. The release files in web/public/companion are generated, ignored and omitted from the source ZIP. Direct flutter run with a separate web server needs a same-origin API proxy. No native runners are bundled.

## Full QA

Build and copy Flutter as above. From web run

```powershell
npm run lint
npm test
npm run build
$env:CHROME_CHANNEL = 'chrome'
npm run e2e
```

Playwright starts a separate Next production process on 127.0.0.1:3226. Install Chromium with npx playwright install chromium if using the default channel instead. Ten tests run with web alone. Three more run when the compiled Flutter app is present. Dashboard previews are saved in docs and the complete screenshots are saved in after.
