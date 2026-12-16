# My Private Teacher 🎯

Reading activities for learners with dyslexia, live at https://myprivateteacher.com.

- **Phoneme Pop** (`/phoneme-pop`): hear a word, split it into its sounds, and put the sounds back in order.
- **Alphabet Whiteboard** (`/whiteboard`): a live tutoring space. The tutor starts a session and gets a 4-digit code. The student joins with it and moves a cartoon hand over an alphabet strip while the tutor watches it move in real time.

## Develop

Run these commands from the `life423/myprivateteacher` checkout, normally the `my-private-teacher` folder.

```bash
nvm install      # Node 24, matching CI and the production container
nvm use
npm ci
npm run dev      # starts both the .env-aware backend :8080 and Vite :3000
npm run build    # production build in dist/
npm test         # game logic, whiteboard geometry, realtime rooms, web server (build first)
npm run test:whiteboard # isolated Chrome desktop/phone teaching checks (build first)
node scripts/check-frame-state.mjs  # actual-hook StrictMode repaint regression on an isolated Vite server
node scripts/check-lesson-controls.mjs # isolated menu, permissions, keyboard and responsive checks (build first)
```

The lesson-controls check supports the same `--dev`, `--browser` and `--output` flags; it checks labeled access, inline writing-line changes, role permissions, focus handling, reduced motion and screen bounds.

The whiteboard regression uses its own ephemeral, in-memory lesson server and no database, accounts, billing, or cloud storage. Use `--browser webkit` for WebKit, `--dev` for Vite/StrictMode, and `--output /path/to/results` to retain its JSON report and screenshots. The frame-state check verifies pending updates survive effect replay, server-added tiles appear without a second click, and unmount cancels outstanding frames.

Open http://localhost:3000. `npm run dev` starts the API/WebSocket backend before Vite and stops both on Ctrl+C. It refuses to start if either development port is occupied, so a different app cannot silently receive picture, account, or room requests. For separate terminals, use `npm run server` and `npm run dev:client` instead.

On Windows, shutdown stops each owned child process tree, including Node's watch-mode backend child, so it does not leave development ports occupied. The shutdown helper runs hidden. Generated articulation SVGs use LF line endings through `.gitattributes`, keeping byte-for-byte renderer checks consistent on Windows.

On Windows and macOS, backend reloads watch only `server` and `shared`. The optional `.env` file is read into the backend environment at startup, so frontend edits and dependency installs do not restart live classrooms. Restart `npm run dev` after changing `.env`.

For the shared picture library, keep `MONGODB_URI` and `AZURE_STORAGE_ACCOUNT` in the local `.env`, then run `az login`. Blob Storage uses your Azure CLI identity locally; that identity needs Blob data access. Cosmos DB also needs to allow your current public IP. If the first database connection fails, the server retries that connection with a bounded backoff; it does not replay account writes. A verified Google identity whose session cannot be saved receives a temporary service error instead of an invalid-login error. Restart `npm run dev` after changing `.env`. The frontend alone cannot serve picture or account requests. Vite forwards `/auth` as well as `/api` and `/ws`, preserving the browser host for session cookies and same-site checks. Local HTTP pages use Google’s popup/referrer headers; production response headers are configured separately.

For local Google sign-in, the OAuth web client used by `GOOGLE_CLIENT_ID` must authorize `http://localhost` and `http://localhost:3000` under Authorized JavaScript origins in Google Cloud Console. An `origin_mismatch` error means the browser origin is not registered there. The existing popup credential flow needs no localhost redirect callback URL. The backend still verifies Google ID tokens before creating an account session. For a temporary local whiteboard-only preview while OAuth is unavailable, stop the existing dev process and run `STRIPE_SECRET_KEY= npm run dev`; this leaves `.env` untouched and disables the lesson billing/sign-in gate only for that launched process. Restart with normal `npm run dev` to restore the configured gate. It does not create a signed-in tutor or unlock account/admin features.

## Run the production container locally

```bash
docker compose up --build             # http://localhost:8080
npm run smoke -- http://localhost:8080   # a tutor and a student make a round trip over /ws
```

The image builds the client, runs the tests (a failing test fails the build), and serves everything from one small Node server, `server/index.js`. It handles long-lived caching for hashed assets, gzip, security headers, redirects from www and the Azure hostname to https://myprivateteacher.com, and the whiteboard's WebSocket endpoint at `/ws`.

## Alphabet Whiteboard

The shared picture catalog keeps the 16 original mouth-position families and adds 12 missing vowel/sequence cards, for 28 main cards. Every card uses one mouth photo and one anatomy diagram in the same layout. Glide instructions and a single-diagram motion cue describe moving sounds. A developer reference inventory tracks individual sounds and optional accent/sequence targets separately; it is not an official Take Flight deck. The source inventory and references are in `src/data/phonemeArticulation.js`.

Materials sits below video with Letters, Pictures and Worksheets tabs. Search is directly below the tabs; each tab remembers its search and scroll position. Letters includes quick letter/team choices and the existing custom tile entry. Worksheets accepts images and PDFs. A private page picker previews a PDF locally; only explicitly selected pages enter the lesson as worksheet images and use the same Magic Select editor. Every imported page consumes one of the eight upload slots shared with ordinary pictures. Games opens inline in the same side area, with the active game's controls first and a Return to materials action that preserves the previous tab, search, scroll and tile draft. Each game description precedes its start action. Bridge and Phoneme Pop reuse the same purple pill-shaped `GameStartButton`, including matching typography, padding and interaction states. Idle video is a compact start row; an active call keeps its controls available when minimized. On mobile, Materials has explicit open, Close and Expand/Reduce controls.

The landing page has an isolated interactive lesson preview with Letter tiles, Sound boxes and Magic Select modes. It creates no room or lesson writes. Watch a 30-second demo opens a captioned video dialog; Join a lesson remains in navigation and opens the four-digit entry. A three-step walkthrough below the hero shows preparing materials, sharing the code and teaching together.

Render only the 12 additions with `node scripts/render-phoneme-articulation.mjs <output-folder> <local-site-url>`, review the exports, and preview the import with `npm run import-library -- <output-folder> --dry-run`. Each card has a stable ID and image hash. Library search supports sound, IPA and keyword. The optional `--all-sounds` export is a developer reference, not an additional catalog to import alongside the grouped cards. The existing room limit remains 32 library cards plus eight uploads.

Both screens draw the same fixed 1600 x 1000 stage, scaled to fit, so a point on a 27-inch monitor is the same point on an iPad. The student's device works out which letter is under the fingertip and sends it with the position as 0-1 coordinates, about 30 times a second, newest position wins. On touch screens the fingertip sits a little above the finger so the child can still see the letter.

`server/realtime.js` keeps rooms in memory, with one tutor and one student each. A room closes a minute after the tutor leaves. Both sides reconnect on their own, and the tutor gets the same code back after a deploy. Join attempts are rate-limited per IP, and only this site's pages can open a connection.

Because rooms live in memory, the Container App runs exactly one replica.

Tools: the compact rail has Select, Draw, Erase and Undo, with the tutor's two-tap Clear board separated below them. Clear board removes current-page ink, counter taps, tiles and placed image/text/mark pieces; it retains the Materials catalog, saved lessons, other pages and board settings. It cannot be undone through ink-only Undo. On desktop, the Tools disclosure matches the rail buttons in size and alignment; disclosure and rail form one vertically centered group with 8px gaps. Short windows bound the group between header and footer and let the rail scroll to keep Clear board reachable. Mobile retains its existing tool layout. Hands and writing lines are in session options. The tutor can still drag either shared glove to guide the student. Student drawing tools and hand controls appear only while Student tools is on, and the server enforces those permissions. The board is one ordered list of strokes: ink sits on two layers so the student's eraser can't touch the tutor's writing, and each person's undo only takes back their own strokes. After a restart, the tutor's browser hands the board back to the server.

Letter tiles: the tutor adds letters or letter teams from Materials, or enters custom tiles separated by spaces (so sh stays one tile). The alphabet strip is a pointing reference. Existing tiles can be moved by either person when their tools permit it, and their final drop coordinates are shared with both screens. The tutor can duplicate, delete, edit, return tiles to the tray, and choose 2–5 sound boxes for snapping. Tile rules and geometry live in shared/tiles.js. Hiding the alphabet expands the board without moving its contents.

Sound boxes is at the top of Materials → Letters. Layers shares the existing zoom footer, so no extra control row reduces the board. The tutor chooses Off or 2–5 boxes and can reset counters without moving tiles or erasing ink. With Select active, tap an empty part of a box to mark a sound; tap again to unmark it. Native keyboard counters support Tab, Enter and Space. Tutor and student see the same marks; student taps require Student tools. Drawing, erasing, dragging an object, and two-finger gestures take priority over counter taps. Show boxes in view adjusts only the current viewer’s zoom. The tutor chooses the phoneme count; the app does not derive it from the number of letters. Shared counters survive room reconnect and tutor restoration after a server restart.

The workspace layout follows the recorded [teaching workspace design decisions](docs/teaching-workspace.md), with the complete research ledger retained in the repository.

## Video calls

The whiteboard has a one-to-one video call in a collapsible panel beside the board. Camera and microphone stay off until each person clicks Start video. The room's WebSocket carries only the call setup (`rtc:*` messages, relayed between the two people in a room); audio and video go directly between the browsers, never through the app server. The client uses the perfect-negotiation pattern, with the student as the polite side.

During a call, a teacher can choose **Float** to free the sidebar. The window follows the incoming picture as a phone rotates. Drag the video to move it or pull its corner to resize it. The smallest size is 128 pixels on the long side when space allows. Select **•••** to open Video controls, where you can choose a corner, use the size slider, expand the call or **Dock** it back in the sidebar. Narrow screens already float the call and use a compact layout when space is tight. The browser remembers desktop and compact positions separately. Students have a fixed preview and still control their own microphone and camera.

Only **Expand** starts the shared teacher-led video view. **Back to board** restores the teacher's previous layout. Local window changes keep the same incoming player and never send placement to the student.

Run `node scripts/check-whiteboard.mjs --filter "Camera corners"` after building to check player continuity, board geometry and the student's independent layout. The **Touch resize** scenario checks the next tap after a drag. WebKit uses stand-in tracks for layout, so verify real Safari calls separately.

A confirmed room rejoin reannounces active video without requesting camera/microphone permission again or changing mute settings. Readiness generations reject duplicate setup and stale descriptions/candidates while accepting older clients. Ending a lesson or replacing its browser tab stops local media, including a pending camera-start request.

When a direct connection isn't possible (strict school or office networks), the call goes through our own TURN relay on Azure:

- Resource group `myprivateteacher-turn` (South Central US): a Standard_B1ls Ubuntu 24.04 VM running coturn, a static public IP with the free hostname `myprivateteacher-turn.southcentralus.cloudapp.azure.com`, and a network security group that only opens the TURN ports (3478 UDP/TCP, 443 TCP for TURN over TLS, relay ports 49152-49252 UDP, and 80 for certificate renewal). There is no SSH; manage it with `az vm run-command`. Roughly $9-10 a month, with a $15 monthly budget alert on the resource group.
- `infra/turn/create.sh` creates it and `infra/turn/setup-vm.sh` configures coturn (a free Let's Encrypt certificate that renews itself, security updates on, no relaying into private networks, per-user and bandwidth caps).
- The app signs a short-lived TURN login for each call with a secret it shares with the relay (the TURN REST API scheme). `scripts/set-turn-secret.sh` creates that secret and installs it on both sides without printing it; run it again to rotate it.
- App settings: `TURN_HOST`, `TURN_SECRET` (a Container App secret) and `TURN_TLS`. Without a secret the app offers STUN only.

Check the relay: `az vm run-command invoke -g myprivateteacher-turn -n turn --command-id RunShellScript --scripts 'systemctl status coturn --no-pager | head -5'`

## Pictures and Magic Select

The tutor adds pictures in Materials → Pictures (Upload picture, or paste an image), and worksheet images in Materials → Worksheets. A worksheet's material classification and filename are shared in room metadata and restored on reconnect, without changing student grants. The browser shrinks each one to at most 1600px as a JPEG before sending it. Pictures live only in the server's memory, for that room: no database and no disk, and they're gone when the session ends or the tutor removes them. `POST /api/rooms/:code/pictures/:id` needs the tutor's room key, and the server checks the bytes really are a JPEG, PNG or WebP. Limits: eight uploaded pictures plus 32 library cards per room, 1.5 MB each, 200 MB across all rooms.

The instructor can open the full picture library before sharing any cards. Add face uses the exact curated mouth-photo crop and finds clear space near the visible board. View card and the card thumbnail open a private, read-only preview; they do not add a session picture or share it with the student. The source image is copied into the lesson only after an explicit add, Show student, Give to student or Give all action. Concurrent additions of the same card share one source image. Loading failures offer Retry, and the catalog reloads after reconnecting.

Adding normally closes the library. Ctrl-click or Command-click keeps it open for more additions; Keep library open provides the same option on touch screens. Search and collection sit behind a compact Search & filters disclosure; active filters and the card count stay visible when it is closed. Search, collection, disclosure state and catalog scroll position survive closing, reopening and returning from a preview, using per-tab session storage. The student can dismiss their drawer by tapping the empty background below its white card panel; gaps between cards and the strip below the header remain inactive.

Opening a picture keeps Magic Select, Draw a box and the add actions visible beside the complete preview. Add face takes the mouth, while Add whole card preserves the complete teaching card. Parts glow on hover and a tap selects one. Add selected part finds clear space; an explicit drag keeps the chosen drop position. For tutors, Magic Select analyzes the entire card so headings, instructions, diagrams and sound labels can be selected too. A predefined mouth-photo region refines the photo crop without hiding the other parts. Student permissions still come only from predefined mouth regions and explicit tutor offers. Uploaded pictures use the same part finder described below. The part finder (`src/whiteboard/materials/regions.js`) runs in the browser with no libraries. It takes the most common colour as the paper, groups everything else into pictures (exactly as drawn, so neighbours only merge if they touch) and blocks of text (small gaps bridged), and keeps a photo's rounded corners. Draw a box is the manual fallback.

An image piece on the board is a window onto its picture (`shared/pieces.js`), so the picture stays whole and the same part can be copied again. With Select, click a piece and drag to move it. Pictures, native text and breves share one proportional corner handle and a compact **Size** slider for continuous resizing. The handle and Size icon use the same diagonal; the slider accepts track taps and keyboard input. A padded dashed selection frame keeps small marks visible, and the board camera stays unchanged. Session image cleanup is available from the options button beside the pinned Pictures/Worksheets search, with a separate current-page confirmation. The contextual toolbar keeps its action row together and the Size slider below it: pictures also offer Crop, Duplicate and Delete; native text and marks offer Duplicate and Delete; letter tiles offer Duplicate and Delete. Crop opens Magic Select/Draw a box and Apply crop updates the same image piece, keeping its source and identity. Zoom controls sit in a separate footer below the working surface; zoom and pan affect only the viewer's screen. Image pieces sit under the ink, so you can write on them, and they sync and lock like letter tiles. New copies reserve clear space even during rapid additions. Amber outlines and the Layers count identify overlaps; the front-to-back list can select covered pictures and move them to Front or Back. The Layers control sits below the internal alphabet instead of covering its letters. The student can always move pieces. The tutor decides what the student may lift out: select a part and tap Give to student. The student sees every picture the tutor adds, with the parts given to them bright and the rest dimmed, and while their tools are on they can take each one once; the server holds them to it and hands over exactly the part given. Let them take it again resets a part. Predefined library regions may be copied repeatedly while student tools are on; explicit tutor offers remain once-only until reset. With tools on the student can resize uploads and other card parts, but library faces and crops contained in their trusted mouth region retain their size. The server enforces that restriction on initial copies, moves and drops; the teacher can still resize faces. Only the tutor adds pictures, duplicates and deletes pieces. If the server restarts mid-session, the tutor's browser sends its pictures back up before the board.

Teaching marks are available in **Materials → Letters → Teaching marks**: breve, macron, schwa, stress mark, cedilla, dot above, circumflex, two dots, silent-letter slash, underline and syllable scoop. Each named choice adds clean native ink only when the tutor selects it. Marks share the existing proportional handle, continuous Size control, Duplicate/Delete and Layers; arrow keys move selected native ink, including permitted student movement with tools off. Selecting an added mark retains the current view when the guide or Materials closes. Removing session images preserves these source-free marks; Clear board removes the current page's marks. Choose marks in a saved activity to keep that private selection in its Tutor guide. These are prepared choices, not a saved arrangement of live board positions; no mark automatically deploys with an activity. Tutors choose the conventions appropriate to their instruction.

## PDF worksheets

In Materials → Worksheets, choose Upload worksheet and select a PDF. Preview pages privately, select up to the remaining upload capacity, then Import. Pages are added sequentially into clear board space. The footer keeps selection, remaining slots, import progress and Stop import visible. Successfully imported pages remain in the lesson if a later page fails or the tutor stops; Retry uses stable page IDs rather than creating duplicates. Choose Done to return to the board, or select more pages while slots remain.

PDF parsing happens locally in a lazy-loaded, pinned PDF.js worker. PDF bytes never go to the picture endpoint. The importer preserves page rotation and renders up to 2400px on the long edge, preferring PNG for text and using a bounded JPEG fallback for detailed scans. Source limits are 20 MB and 200 pages; encoded page images retain the existing 1.5 MB room-upload limit. Password-protected PDFs request an unlocked copy. Images and PDFs remain session materials, not saved lesson assets.

The existing source image, crop, Magic Select, student grants, stacking and reconnect path is reused. Retained bytes keep their actual image MIME type and are restored after server restarts. Clear/rejoin invalidates pending rendering and uploads, while stable retries and room acknowledgments handle accepted uploads whose HTTP response was lost. Students cannot import or manage pages.

Build/dev assets come from `scripts/pdfWorksheetAssets.mjs`: version-matched same-origin fonts, CMaps, decoder WASM and ICC files, plus a separately bundled worker. The content policy allows only same-origin workers, font data and WebAssembly compilation; generic JavaScript eval remains blocked. No CDN worker or PDF viewer scripting layer is loaded. A future PDF.js upgrade must update the pinned package and `PDFJS_VERSION` in `pdfWorksheets.js` together and repeat actual-browser font/decoder tests.

## Content notes

Teaching-tool design follows the source-backed requirements and audit backlog in [TEACHING.md](TEACHING.md). Existing activities are tools for tutors; they are not a complete Take Flight curriculum.

- Managed words start in `server/wordBank.js` and live in Cosmos DB; `src/phoneme-pop/data/wordLists.js` is the offline fallback. Startup corrects only exact active copies of five reviewed legacy seeds (box, fox, pink, bank and think), preserving custom or inactive records. In `display`, vowels carry a breve (short) or macron (long), and `[brackets]` mark letters that make one sound together; they render underlined. Sound tokens and written spelling are distinct: x in box represents /k/ followed by /s/.
- Keyword pictures live in `src/phoneme-pop/data/phonemeSymbols.js`. A picture's name should start with its sound, and no picture should stand for two different sounds.
- Text-to-speech is used for whole words and feedback only. Tutors can model individual sounds live. Recorded isolated sound examples, if added, need instructional review; letter-name speech from TTS is not a reliable phoneme model.

## Deploy

Azure Container Apps: `phoneme-pop` in the `portfolio-apps` resource group. `.github/workflows/deploy.yml` runs the tests on every pull request. Pushes to `main` build the image (tagged with the commit), deploy it, wait until https://myprivateteacher.com/version.txt reports that commit, then run the realtime smoke test against the live site.

Repo secrets: `PHONEMEPOP_AZURE_CLIENT_ID`, `PHONEMEPOP_AZURE_TENANT_ID`, `PHONEMEPOP_AZURE_SUBSCRIPTION_ID` (OIDC sign-in, no password), `DOCKERHUB_USERNAME`, and `DOCKERHUB_TOKEN`.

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

## Maintenance notes

The source review also identified follow-ups that need their own integration work:

- `lessonGate` deliberately permits anonymous teaching when account or billing adapters are absent. Keep both configured for a paid public deployment; changing that fallback needs a deployment/configuration test.
- Stripe customer creation is deduplicated, but concurrent Checkout-session creation is not. Add idempotency before changing the billing workflow.
- Library Blob bytes are downloaded before the HTTP image-size check. Bound the storage download and test that adapter before expanding the catalog's upload trust boundary.
- The tutors' unique Google-subject index is requested asynchronously and failures are currently ignored. Verify existing database/index compatibility before enforcing readiness.

Dependency audit: compatible request-parser and development-tool security updates are included. Two npm audit entries remain for Azure Identity/MSAL. The [upstream MSAL advisory](https://github.com/AzureAD/microsoft-authentication-library-for-js/security/advisories/GHSA-xcx6-jx8p-x3h5) affects its authorization-code flow; this app uses DefaultAzureCredential for Blob access and Google ID tokens for tutor sign-in. The current Azure Identity version requires MSAL 6, while the fix is in MSAL 7.1. A major transitive override or SDK downgrade has not been forced; validate a supported SDK upgrade separately.

## Teaching requirements

Read [Structured literacy teaching requirements](docs/structured-literacy.md) before building lesson activities, sound cards, assessment feedback or tutor preparation. The notes preserve the verified teaching principles, the current card inventory, uncertain tutor annotations and source limits.


### Board pages and saved preparation

The teacher workspace also includes **Calendar** and **Invoices** beside **Your lessons**. Schedule one-off or weekly lessons, attach saved preparation, and explicitly start a fresh classroom when it is time to teach. Create a private invoice draft from a scheduled lesson, then issue it, print it or share its payment link. Manual payment records and corrections are supported. Online invoice payments use separate Stripe Connect configuration with the approved 5% platform fee; live collection stays off until the selected account's server credentials, notifications and pricing rule are configured and verified. The owner selected My Private Teacher's live account and declined a sandbox connection. See [Calendar](docs/scheduling.md), [Invoices](docs/invoicing.md) and [Stripe invoice setup](docs/stripe-invoice-payments.md) for behavior and verification limits.

Tutors can use the page counter at the bottom-left of the board to add a blank page, duplicate the current page, move between pages, or choose **Delete page**. Deletion names the current page and asks for confirmation, with Cancel focused first. It removes that live page and its work, keeps at least one page, and moves both participants to an adjacent page. It cannot be undone. Saved lesson preparation stays in the tutor's profile; opening a deleted activity again creates a fresh activity page. Students follow the tutor's active page. Each of up to 24 pages preserves its drawing, tiles, pictures, sound boxes and game during the live room; page switching keeps video and Materials mounted. The alphabet remains a pointing reference, not a source of draggable tiles.

Open **My account → Prepare lesson**, or `/lessons`, to create a private preparation with ordered **Review**, **Build words**, **Dictation** and **Read** activities. Select letters/cards, enter private prompts or targets, and upload an image or selected PDF page. Save, then choose **Teach this lesson**. Inside the whiteboard, the **Tutor guide** launcher opens the private teaching guide. **Start activity**, the activity chooser, and **Previous / Next** open the appropriate board page and prepare its letter tiles and sound boxes. They do not deploy pictures or worksheets, or change the camera to frame them. Returning preserves the page's live work. A changed selection of public materials gets a fresh page; private review-note edits preserve the existing page.

**Included lessons** appears above **Your lessons** in preparation. **Use this lesson** opens the tutor’s private copy directly in the classroom and starts its first activity once the room is ready. **Short a practice** is one lesson family, assuming the learner already knows a, m, s, t and p. Its illustrated edition has seven steps: review, an apple/mouth sound cue, breve-guided word reading, a one-change word chain, private dictation, ordinary-print connected reading and a separate mat/map meaning task. Four consistently typeset source images reuse an existing mouth photograph and diagram plus three original generated illustrations. Tutors check readiness and enable Student tools when the learner needs to move tiles or write.

**Teaching pieces** in the Tutor guide provides relevant mouth/sound cards for review and the selected source images for Read activities. **Choose parts** opens a tutor-only source chooser without adding the sheet to the room. The reviewed short-a images have 27 named selections, including a separate **Breve**. Names and fine selections are enabled only for the exact verified image bytes and dimensions. On the word-work sheet, Magic Select has 31 precise targets for every individual letter body and all seven separate breves; the other reviewed sheets also expose their target letters. Letter selections create the existing native letter tiles, the breve is a movable vector mark, and the sound-box selection uses the existing sound boxes. Known word, sentence and instruction choices render as native text in the board's font and ink color, without paper, photo borders or shadows. These are movable/resizable text objects, not a text editor. Photographs and diagrams retain their normal image appearance. Unknown images remain crop selections; this is not general OCR.

Use **Add selected part to board**, drag a selection, or use the named controls to choose a small part without precise pointing. The chooser stays open for several additions, preserves the current camera, and has no whole-page add action. A breve can sit above a letter tile and be selected independently. Its selected state uses the same padded dashed outline, single external corner handle and **Size** slider as pictures and native text. The frame and handle remain comfortably sized independently of the mark and board zoom. Arrow keys still nudge a selected native piece, with Shift for a larger step, without a permanent keyboard-instruction row in the compact toolbar. Dictation targets stay private and do not produce suggested pictures.

Prepared backing images use the `lesson-source` material classification and are omitted from the student's Pictures and Worksheets lists. Native pieces retain source/crop provenance for the existing permission, copy and recovery paths; they do not require another image upload for every letter or mark. Source bytes still back image crops, so cropping and material classification are display choices, not secure redaction. The toolbar's **X** and Escape deselect the object and close its controls; they leave the object on the board.

The **Guide** button opens a private, wide Tutor guide. Where the adaptive desktop layout has a side column, it replaces the tutor's materials/video column, while the tutor's board fits beside it and the tool rail collapses to a labelled Show tools button. The tutor can reopen the rail; closing the guide restores the earlier rail preference. Opening or closing the guide changes only the tutor's local fit; it does not send a student focus command. Closing restores the earlier tutor view unless the tutor intentionally panned or zoomed while the guide was open. Students keep their normal view. Close guide or Escape returns to the board, and the guide keeps unsaved notes when reopened. Model, Practice and Check blocks make the original pack usable while teaching; Background stays behind a disclosure, with fixed Previous/Next controls. On phones and narrower/tall-tablet layouts the same guide overlays the available screen below the measured session header. **Lesson controls** opens in a body portal above the guide, keeping both the commands and the guide available.

**Review next time** and its optional note are saved explicitly. Saving preparation does not record a call or persist the student's live drawing. Plans, private prompts, review notes and worksheet images remain under the authenticated tutor's account until deleted. Student room messages receive only the selected public materials; dictation targets stay private. The application does not prescribe or reproduce a proprietary teaching sequence.

Storage reuses `MONGODB_URI` (`myprivateteacher.lessons`) and the existing private Blob `library` container under a separate `private-lessons/` prefix. The server identity needs read, write and delete access to that prefix. Image bytes stay in Blob Storage; Mongo stores bounded metadata and preparation. Account deletion revokes access before removing saved preparation and files; interrupted cleanup remains retryable. Existing local development credentials were checked with a temporary create/read/delete probe; deployment identity permissions must be checked when deploying this branch.

Included originals use `myprivateteacher.lesson_templates` and immutable, SHA-256-verified images under `library/lesson-templates/`. Private copies reference those image bytes instead of duplicating them. Removing a copy or an account cannot remove the shared original. The public catalog contains summaries; full teaching plans require tutor sign-in. Publish a reviewed original with `node --env-file-if-exists=.env scripts/publish-lesson-template.mjs`; rerunning verifies the same version and creates no duplicate. The first version remains in `content/lessons/short-a-first-practice/`; the illustrated edition, coding review, editable SVG pages and illustration prompts/provenance are in `content/lessons/short-a-teaching-pack/`. Rebuild the four pages with `node scripts/render-short-a-pack.mjs`. Published versions are immutable; a verified later edition supersedes the earlier catalog entry while older image URLs and customized private copies remain valid. The same family reuses the tutor’s saved lesson ID. An unchanged earlier plan can receive the new materials while preserving review flags/notes; customized plans stay unchanged. Reopening an existing classroom does not restart its activity or duplicate its materials.

Verification commands after `npm run build`:

```sh
npm test
node scripts/check-board-pages.mjs --browser chrome
node scripts/check-saved-lessons.mjs --browser chrome
node scripts/check-starter-lesson.mjs --browser chrome
node scripts/check-teaching-pack.mjs --browser chrome
```

The browser scripts use isolated fixture services and real tutor/student sockets, without a real account, cloud data or live camera/microphone. `--browser webkit` runs the same flows in WebKit. Phone checks are emulated; Chrome uses trusted touch.

The November 1 teaching-pieces change passes the production build and all 683 tests in 81 suites. Browser checks covered individual word, sentence and picture additions, native letter-tile/sound-box interaction, unchanged camera views, toolbar dismissal and student material lists across phone, tablet and desktop layouts. Physical-device touch, screen readers, 200% text enlargement and measured Core Web Vitals remain separate validation work; see [the workspace verification record](docs/teaching-workspace.md#tutor-controlled-teaching-pieces--november-1-2026).

The November 2 native-selection and controls-layering change passes the production build and all 713 tests in 85 suites. Its checks are recorded in [Native teaching selections and controls layering](docs/teaching-workspace.md#native-teaching-selections-and-controls-layering--november-2-2026). They cover separate breve/letter selection, board-native rendering, tutor/student agreement, independent movement, keyboard nudging, reload recovery, unchanged camera and responsive controls. Physical-device touch, screen readers, 200% text enlargement and measured Core Web Vitals remain separate validation work.
