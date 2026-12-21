# Development and deployment

[My Private Teacher](../README.md) · [Classroom guide](classroom.md) · [Deployment workflow](../.github/workflows/deploy.yml)

Run commands from the repository root. The public product is My Private Teacher. The npm package, Docker image, and some Azure resources retain the original `phoneme-pop` name.

## Local development

Use Node.js 24, matching [the project version](../.nvmrc), CI, and the production container. If you use nvm, run `nvm install` and `nvm use` from this directory.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The development script starts the API and WebSocket server on port 8080 before starting Vite. Vite proxies `/auth`, `/api`, and `/ws` to that server, preserving the browser host for session cookies and same-site checks. Both ports must be free. If something else holds 3000, run `FRONTEND_PORT=3001 npm run dev` (or `FRONTEND_PORT=3001 npm run dev:client`); sign-in cookies, same-site checks and the classroom socket all follow the page's own origin, so no other setting changes. Ctrl+C stops both processes, including owned child processes on Windows. To use separate terminals, run `npm run server` and `npm run dev:client`.

On Windows and macOS the backend watches only `server/` and `shared/`. Restart the development server after changing the optional root `.env` file. Keep credentials out of Git and the client bundle.

### Optional services

| Feature | Configuration |
| --- | --- |
| Tutor accounts | Set `MONGODB_URI` and `GOOGLE_CLIENT_ID`. Register `http://localhost` and each dev origin you use (`http://localhost:3000`, plus e.g. `http://localhost:3001` with `FRONTEND_PORT`) as authorized JavaScript origins for the Google web client. |
| Shared picture library | Set `MONGODB_URI` and `AZURE_STORAGE_ACCOUNT`. Run `az login` with an identity that has Blob data access. Allow the development IP in the Cosmos DB firewall. |
| Saved preparation | The database holds plans and metadata. The server needs read, write, and delete access to the `private-lessons/` prefix of the private `library` Blob container for saved materials. |
| Tutor subscriptions and invoices | Subscription checkout and teacher invoice payments have separate configuration. See [invoicing](invoicing.md) and [Stripe integration history](stripe-invoice-payments.md) before enabling online payments. |
| Video relay | Set `TURN_HOST`, `TURN_SECRET`, and `TURN_TLS` for the relay. See [Video transport](#video-transport). |

Google sign-in uses a popup. An `origin_mismatch` usually means the current browser origin is missing from the authorized origins; in development the sign-in page names the origin to register under the button. No localhost redirect callback is needed, and there is deliberately no development sign-in bypass: local sessions are real Google sign-ins checked by the same server code as production.

The server accepts state-changing requests and the classroom WebSocket only from pages whose `Origin` matches the host they were sent to ([origins.js](../server/origins.js)). This one rule covers production, the built app on 8080 and Vite on any port. `EXTRA_ORIGINS` (comma-separated) adds cross-host origins for the socket only. The backend verifies the Google ID token before creating an account session. If verification succeeds but saving the session fails, check database connectivity and firewall rules. The server retries initial connections with bounded backoff and does not replay account writes.

The app is free: starting a lesson needs a tutor signed in with Google, and nothing else. Paid plans (trial, Stripe Checkout, a plan required to teach) are switched off unless `SUBSCRIPTIONS_REQUIRED=true` is set, so the Stripe keys alone no longer gate teaching. For an isolated local whiteboard preview without sign-in, use a fresh checkout without cloud credentials (no `MONGODB_URI` or `GOOGLE_CLIENT_ID`); anyone can then start a lesson.

## Tests

Build before running the server and browser tests. They use the production files in `dist/`.

```sh
npm run build
npm test
npm run test:whiteboard
```

The whiteboard suite uses a temporary in-memory server and real tutor and student WebSocket connections. It does not require cloud accounts or a live camera. Chrome is the default. Use `--dev` for Vite and React Strict Mode, `--browser webkit` for layout checks, and `--output <directory>` to keep reports and screenshots. For example, run `npm run test:whiteboard -- --filter "Camera corners"`.

| Check | Command |
| --- | --- |
| Paired desktop browsers | `npm run test:lesson-browsers` |
| Sound Bingo, solo play, paired cards, confirmations and video | `node scripts/check-whiteboard.mjs --filter "Sound Bingo"` |
| Word Ladder, retries, student view and call layout | `node scripts/check-whiteboard.mjs --filter "Word Ladder"` |
| Touch resizing and camera rotation | `node scripts/check-whiteboard.mjs --filter "Touch resize"` |
| Strict Mode repaint and pending updates | `node scripts/check-frame-state.mjs` |
| Lesson controls, permissions, focus, and keyboard access | `node scripts/check-lesson-controls.mjs` |
| Page switching and deletion | `node scripts/check-board-pages.mjs --browser chrome` |
| Saved lessons | `node scripts/check-saved-lessons.mjs --browser chrome` |
| Starter lesson and illustrated edition | `node scripts/check-starter-lesson.mjs --browser chrome` and `node scripts/check-teaching-pack.mjs --browser chrome` |
| Teaching marks | `node scripts/check-teaching-marks.mjs` |
| Calendar and invoices | `node scripts/check-calendar.mjs <directory>` and `node scripts/check-invoices.mjs <directory>` |

The browser matrix requires the corresponding browsers installed. Chrome, Edge, and Firefox use simulated media. WebKit uses stand-in tracks for layout. Test physical Safari devices separately, including audio in both directions, camera rotation, and reconnecting after a network interruption.

## Run the production container locally

```sh
docker compose up --build
```

Open [localhost:8080](http://localhost:8080). In a second terminal, run `npm run smoke -- http://localhost:8080`. With anonymous teaching enabled, this verifies a pointer, stroke, and tile drop. On a gated deployment the smoke test checks that unsigned creation is refused and the join endpoint responds.

The [Dockerfile](../Dockerfile) builds the client and runs the test suite before packaging the server. A single Node process serves the client, handles compression, caching and response headers, redirects production aliases to the canonical host, and accepts WebSockets at `/ws`.

## Whiteboard code map

Start in `src/whiteboard/TutorRoom.jsx` or `StudentRoom.jsx` for the corresponding lesson screen. Both use `useWhiteboard.js` for local board state and outgoing updates. Tests live alongside the modules they cover.

| Folder under `src/whiteboard/` | Responsibility |
| --- | --- |
| `controls/` | Tools, page navigation, lesson controls and games |
| `layout/` | Responsive panels, floating tools and sidebar sizing |
| `materials/` | Tile creation, the picture library, worksheets and Magic Select |
| `objects/` | Board pieces, placement, layers and resizing |
| `stage/` | Board rendering, zoom, drawing, hands and pointer interactions |
| `video/` | Call state, media and video layout |

The alphabet strip is a shared pointing reference. Create tiles through Materials. Keep board dimensions, the alphabet and room code validation in `shared/whiteboard.js` so both clients and the server agree.

`server/realtime.js` manages rooms, checks access and routes messages to the handlers in `server/realtime/`. Lesson pictures are temporary room data. The reusable library keeps metadata in MongoDB/Cosmos and image bytes in private Azure Blob Storage.

## Teaching assets

Read the [teaching requirements](../TEACHING.md) and [structured literacy notes](structured-literacy.md) before changing activities or adding materials.

### Words and sounds

- [Managed words](../server/words/wordBank.js) live in Cosmos DB. The [offline list](../src/phoneme-pop/data/wordLists.js) is the fallback. Startup corrects exact, active copies of five legacy entries (*box*, *fox*, *pink*, *bank*, and *think*). It preserves custom and inactive records.
- In `display`, a breve marks a short vowel and a macron marks a long vowel. The app underlines letters grouped in `[brackets]` to show one sound. Keep sound tokens separate from spelling. For example, the *x* in *box* represents /k/ followed by /s/.
- Each [keyword picture](../src/phoneme-pop/data/phonemeSymbols.js) should start with its intended sound and represent only that sound. Use text-to-speech for whole words and feedback. Tutors model individual sounds live. Have a literacy specialist review any new isolated sound recordings.

### Articulation cards

The [sound inventory](../src/data/phonemeArticulation.js) covers 16 mouth-position families and 12 vowel and sequence cards. To render the 12 additions, run `node scripts/render-phoneme-articulation.mjs <output-folder> <local-site-url>`. Review the output, then preview the import with `npm run import-library -- <output-folder> --dry-run`. Each card has a stable ID and image hash. Keep the overlapping `--all-sounds` reference export separate from the grouped catalog.

### Included lessons

The [first edition](../content/lessons/short-a-first-practice/) and [illustrated short-a pack](../content/lessons/short-a-teaching-pack/) contain the lesson sources. Rebuild the four illustrated sheets with `node scripts/render-short-a-pack.mjs`. Generated SVGs use LF line endings.

After reviewing the assets and checking the target environment, use `node --env-file-if-exists=.env scripts/publish-lesson-template.mjs` to publish to the configured database and Blob store. Published versions are immutable. Reruns verify SHA-256 hashes without duplicating the template. Tutor copies reference the versioned originals under `library/lesson-templates/`. Publish revisions as new versions so older copies and links continue to work.

### Magic Select and PDFs

The [region finder](../src/whiteboard/materials/regions.js) runs in the browser. It treats the most frequent color as paper, groups touching picture regions, and bridges small gaps in text. **Draw a box** provides manual selection. The illustrated lesson also defines named regions that map to board objects.

The [PDF build script](../scripts/pdfWorksheetAssets.mjs) bundles the worker, fonts, CMaps, decoder WebAssembly, and color profiles for same-origin use. Update the pinned PDF.js package and `PDFJS_VERSION` in [pdfWorksheets.js](../src/whiteboard/materials/pdfWorksheets.js) together. Repeat the browser tests for font rendering and image decoding after upgrades.

## Video transport

The WebSocket carries WebRTC setup messages. Each peer negotiates the call in its browser, with the student acting as the polite peer during simultaneous offers. The original remote media element owns audio. Enlarged video and popup previews reuse the stream without adding another audio player. After a confirmed room rejoin, each side announces readiness again. Generation IDs prevent stale call messages from taking over a new connection.

When direct connections fail, the configured TURN relay can carry media. The server signs short-lived credentials with a secret shared with coturn. Without that secret the app has no TURN credentials.

- [Relay provisioning](../infra/turn/create.sh) creates the Azure VM and network resources in `myprivateteacher-turn`. [VM setup](../infra/turn/setup-vm.sh) configures coturn, certificate renewal, security updates, and relay limits.
- The deployment uses UDP/TCP 3478, TCP 443 for TURN over TLS, UDP 49152–49252 for relay traffic, and TCP 80 for certificate renewal. Manage the VM through Azure Run Command.
- [Secret setup](../scripts/set-turn-secret.sh) installs a shared secret on the app and the relay. Running it again rotates that secret.

Run this command to check the relay service.

```sh
az vm run-command invoke -g myprivateteacher-turn -n turn --command-id RunShellScript --scripts 'systemctl status coturn --no-pager | head -5'
```

## Deployment

The [GitHub Actions workflow](../.github/workflows/deploy.yml) tests pull requests. A push to `main` also builds and publishes the commit-tagged image, updates the `phoneme-pop` Container App in `portfolio-apps`, waits for [version.txt](https://myprivateteacher.com/version.txt) to match the commit, and runs the realtime smoke check.

Rooms live in memory. The app can scale to zero while idle and runs at most one replica. Supporting multiple active replicas would require shared room state or routing each room to a single server.

The workflow uses `PHONEMEPOP_AZURE_CLIENT_ID`, `PHONEMEPOP_AZURE_TENANT_ID`, and `PHONEMEPOP_AZURE_SUBSCRIPTION_ID` for Azure OIDC sign-in, plus `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` for image publishing.

## Maintenance notes

- `lessonGate` deliberately permits anonymous teaching when account or billing adapters are absent. Keep both configured for a paid public deployment. Changing that fallback needs a deployment/configuration test.
- Stripe customer creation is deduplicated, but concurrent Checkout-session creation is not. Add idempotency before changing the billing workflow.
- Library Blob bytes are downloaded before the HTTP image-size check. Bound the storage download and test that adapter before expanding the catalog's upload trust boundary.
- The tutors' unique Google-subject index is requested asynchronously and failures are currently ignored. Verify existing database/index compatibility before enforcing readiness.
- A previous dependency review flagged an [MSAL advisory](https://github.com/AzureAD/microsoft-authentication-library-for-js/security/advisories/GHSA-xcx6-jx8p-x3h5) in the Azure Identity dependency tree. The app uses DefaultAzureCredential for Blob access and Google ID tokens for tutor sign-in. Check the current lockfile and test supported Azure SDK upgrades before changing transitive versions.
