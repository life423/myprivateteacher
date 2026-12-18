# My Private Teacher

**Live, one-on-one structured literacy lessons for students with dyslexia.**

Teach reading, spelling, and phonics on a shared whiteboard with video. Prepare activities, schedule lessons, and invoice families from the same workspace. Tutors sign in with Google. Students join with a link or a four-digit code. They don’t need an account.

[Try the whiteboard](https://myprivateteacher.com/) · [Join a lesson](https://myprivateteacher.com/whiteboard) · [Tutor sign-in](https://myprivateteacher.com/login) · [Run locally](#run-locally)

[![Teacher view of a connected lesson. The tiles sh, i, and p each occupy one of three sound boxes, with a pointing hand under sh.](docs/images/whiteboard.png)](https://myprivateteacher.com/)

*Four letters, three sounds.* Say **ship** and ask the student to tap one box for each sound. Add `sh i p` in the **Letters** tab. The spaces separate tiles, so **sh** stays together. Have the student move the tiles into the boxes, blend the sounds, and read the word back.

## From preparation to the next lesson

1. **Prepare.** In [Your lessons](https://myprivateteacher.com/lessons), make a private copy of **Short a practice** or build your own sequence of Review, Build words, Dictation, and Read activities. Save materials, teaching marks, and prompts with each activity.
2. **Schedule.** Add a one-time or weekly lesson to the [Calendar](https://myprivateteacher.com/calendar). Attach a plan or start with a blank board. Edit a single date or the whole series.
3. **Teach.** Start the lesson and share the link or code. Open **Lesson plans** for the private tutor guide. The student follows the active board page while you decide when to reveal a picture, word, or worksheet.
4. **Review.** Flag an activity with **Review next time** and save a private note. Reopen the plan at the next session without having to rebuild it.
5. **Invoice.** Create a draft from the scheduled lesson or start in [Invoices](https://myprivateteacher.com/invoices). Issue and print the invoice, record an offline payment, or share a payment link by email. Eligible U.S. tutors can connect Stripe to accept online payments in USD.

## Inside the classroom

| Tool | What you can do |
| --- | --- |
| **Shared whiteboard** | Show and resize the left and right pointing hands, change the writing lines, draw, erase, and undo your own strokes. Add, duplicate, or delete pages. Switch pages without losing the work on each one. |
| **Tiles and sound boxes** | Build words with letters and spelling patterns. Choose two to five boxes, tap out sounds together, and reset the counters without moving the tiles. |
| **Teaching marks** | Place and resize 11 marks, including a breve, macron, schwa, silent-letter slash, and syllable scoop. Keep frequently used marks ready in a saved activity. |
| **Pictures and worksheets** | Browse 28 articulation cards, add a mouth photo or a full card, upload an image, or preview a PDF and import just the pages you need. |
| **Magic Select** | Pull a piece from a worksheet or draw a box around it. On supported lesson sheets, individual letters become tiles, words become movable text, and a breve can move independently of its vowel. |
| **Video** | Float, move, resize, or dock the incoming picture. It follows the camera’s orientation. Select **•••** for controls or **Expand** to bring both participants into a teacher-led video view. |
| **Student tools** | Let students select and move pieces, draw, and erase. Students can switch back to Select after writing, focus on the board, or fit it to their own screen. |

On a wide screen, the tutor can resize the sidebar and move the floating camera without changing the student’s view. Each participant chooses when to start video and can mute their microphone or turn off their camera.

### Practice together or independently

- **[Alphabet Bridge](https://myprivateteacher.com/bridge)** — Fill gaps in the alphabet to build a bridge, one missing letter at a time.
- **[Phoneme Pop](https://myprivateteacher.com/phoneme-pop)** — Hear a word, break it into sounds, and put them back in order. During a lesson, the tutor can choose a level and reveal the next sound.
- **[Sound Bingo](docs/classroom.md#sound-bingo)** — Listen for a sound and tap the matching letters. Play independently at `/sound-bingo` or join a tutor on a shared card or two separate cards.

Open **Games** on the board for a shared activity. In [Word Ladder](docs/classroom.md#word-ladder), the tutor reads a chain of five words and the student changes one sound at a time. Students can also play it on their own at `/word-ladder`. For a quick introduction, the [home page](https://myprivateteacher.com/) includes an interactive practice board and a captioned 30-second demo.

## What stays private

Directions, dictation targets, and review notes are private to the tutor. Saving a plan doesn’t save a recording or a student’s live drawings. Pictures uploaded during a call belong to that room. To reuse a worksheet, save it in the lesson builder.

**Before sharing a worksheet**, remove any information the student shouldn’t receive. A crop can still reference the original image. See the [privacy policy](https://myprivateteacher.com/privacy).

## Run locally

Run these commands from the repository root with **Node.js 24** and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Vite forwards API, authentication, and WebSocket requests to the Node server on port `8080`. Set `FRONTEND_PORT` to use another port; see [development](docs/development.md) for local Google sign-in. To try both roles, start a [local whiteboard](http://localhost:3000/whiteboard/teach) and open the lesson link in a second browser window.

The basic whiteboard runs without cloud credentials. See the [development guide](docs/development.md) to configure Google sign-in, storage, payments, and video relay services.

### Build and test

[![Test and deploy](https://github.com/life423/myprivateteacher/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/life423/myprivateteacher/actions/workflows/deploy.yml)

```sh
npm run build
npm test
npm run test:whiteboard
```

Build first because the server tests use `dist/`. The whiteboard suite runs paired browser sessions with an isolated server and simulated media. It uses Chrome by default.

## Project guide

The React and Vite client communicates with a Node.js and Express server over HTTP and WebSockets. WebRTC carries the call. The app uses MongoDB-compatible storage for account data, Azure Blob Storage for saved images, and Stripe for subscriptions and eligible online invoices. Administrators manage tutor access, invitations, activity, and lesson payments.

| Guide | What’s inside |
| --- | --- |
| [Classroom and lesson guide](docs/classroom.md) | Board controls, video, materials, lesson copies, and recovery |
| [Teaching principles](TEACHING.md) and [structured literacy notes](docs/structured-literacy.md) | Sound and spelling conventions, instructional examples, and content review |
| [Workspace design](docs/teaching-workspace.md) | Tutor and student workflows, accessibility decisions, and design research |
| [Scheduling](docs/scheduling.md) | Recurrence, time zones, and calendar behavior |
| [Invoicing](docs/invoicing.md) and [online payments](docs/classroom.md#schedule-and-bill) | Invoice states, payment links, fees, and reconciliation |
| [Development and deployment](docs/development.md) | Code map, environment, browser checks, Docker, and Azure operations |

## License

© 2026 Andrew Clark. All rights reserved. My Private Teacher is proprietary software. See the [license](LICENSE).
