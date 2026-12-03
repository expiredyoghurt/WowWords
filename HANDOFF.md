# Wow Words: handoff

Version 0.6.0, written 26 Nov 2026. Read this first, then `README.md` (run, test, deploy) and `CHANGELOG.md` (what changed in each release).

## 1. What the game is

A tap-only vocabulary game for Singapore primary pupils (P2 to P6). Pupils never type. They swap plain words for better ones, match phrases to meanings, fit a phrase to a scene, build a sentence from chunks, put a short story in order, and (in two zones) keep the one phrase that fits and take the extras out.

It runs on Cloudflare Workers with D1. The pupil game is plain static files in `public/` (classic scripts, `window.WW`, no build step). Only `/api/*` runs the Worker.

**What it does not do.** It is practice with phrases. It has not been tried with children, and nothing here shows it improves writing. Do not say it does in the guide, the README or to teachers.

### Zones, levels and items (310 items)

| Zone | Global levels | Items | Item ids | Source of the wording | Intended for |
|---|---|---|---|---|---|
| Feelings | 1 to 8 | 80 | `F1-01` to `F8-10` | Vocabulary guides Jeremy supplied (extracted text in `pdf-text/`) | P4 to P6 |
| Idioms | 9 to 16 | 80 | `I1-01` to `I8-10` | Written by Claude, not checked against a source list | P4 to P6 |
| Words | 17 to 22 | 60 | `W1-01` to `W6-10` | Written by Claude, not checked against a source list | P2 and P3 |

Levels are numbered globally (1 to 22) so no pupil progress ever needed migrating when zones were added. Inside a zone the level is `global - (first - 1)`, which is the number in the item id.

## 2. Who sees what

- **Every class has all three zones.** The pupil picks one with the buttons on the home screen. The first level of each zone is open; finishing a level opens the next one in the same zone.
- **Junior mode** is a per-class switch on the teacher page (`classes.junior`, migration `0002_junior.sql`). A Junior pupil starts with **Words only**, with every question read aloud, tap-to-hear on words, bigger buttons, and a Swap in place of Less is more.
- **Trailblazer badge.** A Junior pupil who finishes all six Words levels (each at least once, at least 1 star) earns it. It opens Feelings and Idioms **for that pupil only**. It is worked out from the pupil's own progress, not stored, so changing the rule changes who has it. The rule is `AHEAD_STARS` in `public/js/engine.js` and `src/classes.js`; both must match. Badge name is `BADGE_NAME` in the engine. Jeremy chose "Trailblazer" (other candidates were "Ahead of the Level", "Level Leaper").
- "100% of the Words" was read as "all six levels finished once", not "knows all 60 words". Jeremy was told this and did not object. A stricter rule (for example 2 stars on every level) is a one-line change.

## 3. Rules a new owner will trip over

- **Round.** A level's first round has the five basic activities (swap, match, scene, build, story). Later rounds end with scene, build or less by `rounds % 3` (Junior zones use a second Swap instead of Less).
- **Stars.** 5 first-try rights = 3 stars, 3 or 4 = 2, otherwise 1. Finishing a round marks the level done whatever the stars, and keeps the best. Cards (phrases collected) are earned once and never lost.
- **First-try right.** A hint on try two never counts as first time right. Match and Less is more get no hint.
- **Practise** mixes phrases from the zones the pupil can see.
- **Progress shape:** `{v, mute, calm, levels, cards, missed, seen, wisely, rounds, pet, mem, lg, used}`. `mem[id]` is the per-phrase memory (box, last day, distinct right days, activities bitmask, update time, Secure stamp). `used` is owned by the server (writing_spots) and a device can never set it. The progress rules (sanitize, merge) live in `public/js/engine.js` only; `src/progress.js` imports that file, so the device and the server cannot disagree. Guests (`Just try it`) never make a network request. Signed-in pupils sync progress and finished rounds; each round carries a `rid` made on the device, so a retry after bad wifi is counted once (`outbox` in localStorage).
- **localStorage keys:** `ww.progress`, `ww.progress.p` (per pupil), `ww.class` (saved class incl. `junior`), `ww.outbox`, `ww.zone`.

## 4. Repo map

```
public/            the game and the teacher page (static)
  index.html, teacher.html, sw.js (offline cache; version is bumped with the release)
  js/engine.js     pure game rules (UMD, no DOM): levels, zones, questions, checking, stars, unlocks
  js/activities.js the six activity screens
  js/app.js        screens, navigation, Junior mode, Trailblazer card
  js/art.js        all SVG art: mascot, face/badge glyphs per group, rosette
  js/net.js        sign-in, sync, outbox, validation mirrored from the server
  js/teacher.js    teacher page
  js/items-data.js GENERATED (window.WW_DATA). Never edit by hand.
src/               Worker: index.js routes, pupil.js, classes.js, accounts.js, auth.js, progress.js
migrations/        0001_init.sql, 0002_junior.sql, 0003_v1.sql
content/           the authored data (see section 6)
scripts/           build-items, check-content, make-review, make-icons, serve
test/              engine, server, ui, version, visual (+ helpers/d1.mjs, a SQLite stand-in for D1)
docs/              Wow-Words-Guide.pdf (0.6.0) and docs/guide-src/ (how to rebuild it)
```

**Server/API.** Pupil: `POST /api/class` (look up a class code), `POST /api/login`, `GET/PUT /api/progress`, `POST /api/round`. Teacher: `POST /api/teacher/login`, then everything under `/api/t/` (classes, pupils, class table and heat map, teacher accounts). `GET /api/meta` returns the version. Secrets: `teacher_user`, `teacher_password` (required), `session_secret` (optional). A rate limit (`RL_LOGIN`) guards logins.

**Database.** `classes` (code, `junior`), `pupils`, `progress` (one JSON blob per pupil), `rounds`, `answers` (one row per item asked, with `kind` and, when wrong, `chosen`), `writing_spots` (phrases a teacher saw in writing), `teachers`, `teacher_classes`, `meta`. The server clamps and sanitises everything a device sends (level 1 to 22, item id pattern, activity kinds).

## 5. Run, test, deploy

```
npm install
npm run serve          # add ?seed=7 for a repeatable game
npm test               # build items, content check (+ self-test), engine, version, server, ui, visual
npm run test:visual:update   # only after a deliberate design change
```

- Do **not** `npm i playwright`; the visual suite uses the machine's Playwright and Chromium.
- Bump the version in five places together (package.json, `public/sw.js`, `public/js/app.js`, `src/version.js`, top of CHANGELOG). `npm run test:version` checks it.
- Deploy: `npx wrangler d1 migrations apply wow-words --remote`, then `npx wrangler deploy`. Moving up from anything before 0.5.0 needs the migrations command. 0.6.0 itself adds no migration.
- The last full `npm test` passed on 26 Nov 2026 (engine 23, version 1, server 9, ui 17, visual suite at six screen sizes).

## 6. Content pipeline

```
content/levels/L1..L22.json  +  meta.json  +  lessismore.json
        -> scripts/build-items.mjs -> content/items.json + public/js/items-data.js
        -> scripts/check-content.mjs  (an independent checker; --self-test makes 12 deliberate breaks and all must be caught)
        -> scripts/make-review.mjs   -> content/REVIEW.md  (what a teacher reads to approve the wording)
```

**Level file.** `{group, items[], story}`. An item: `n` (guide number, Feelings and Idioms), `hw` headword, `forms`, `kind` (part of speech), `m` meaning, `use` (the phrase inflected for a sentence), `g` (m/f for pronouns), `sw` (swap sentence, `{{plain words}}` marked), `sc` (scene with `___`), `b` (build chunks separated by `|`), optional `reg`. A story is `{sentences[3], phrase (which sentence carries the phrase), reason}`.

**`meta.json`** holds zones, groups and the `allowed` map of which groups may supply each other's distractors (Words: same part of speech only).

**Less is more** (`lessismore.json`, 32 paragraphs, levels 1 to 16 only). Three sentences with `{{phrase|plain}}`. One is the event that causes the feeling. The other two are ordinary moments marked with "As usual" or "Like every". The child keeps the one phrase that fits the event.

**Checker rules worth knowing** (they reject a lot, by design):
- Build-a-sentence must have exactly one valid order, shaped (first)(AUX)(CONT)(PREP | CONN PRON | CLOSE)(last). AUX is was/were/had/felt/looked/seemed/began/got. PREP is at/in/on/with/after/before/during/for/from/by/to (not "of", "about", "until", "down").
- A meaning must not reuse the phrase's own words.
- Scene text is exactly two sentences. A closing quote must be followed by a lowercase word.
- Curly quotes and British spelling.
- "Chatty" (dialogue) items need quotes in all three texts and are never used as distractors.
- Words zone extras: swap at most 14 words, scene sentences at most 11, build at most 8.
- `CHECK:` lines are warnings, not failures. Current ones are words on a blocked list (for example "dead on one's feet", "steal someone's thunder") that Jeremy or a teacher should look at.

## 7. Known gaps and debts

1. **Idioms and Words wording is unreviewed.** Claude wrote it. Read `content/REVIEW.md` item by item before pupils use it. Idiom headwords have not been checked against any source list.
2. **No tests with real pupils or real tablets.** Junior auto read-aloud depends on a British voice being installed on the device. Not tried on the deployed Worker, only on the local D1 stand-in.
3. **The regular-class progress table is very wide** (16 level columns, plus Words once played). It scrolls sideways. Not redesigned.
4. ~~Heat map shades small samples~~ Fixed in 1.0: fewer than five answers is grey.
5. **Guide is hand-written** and must be updated by hand each release (see `docs/guide-src/README.md`).
6. **Badge rule is derived**, so it cannot be revoked per pupil. Say so if a teacher asks.
7. `Wow-Words-REVIEW-*.md` files delivered alongside zips are copies of `content/REVIEW.md`; regenerate with `npm run make:review`.

## 8.00 v1.0 built: honest data, "use it", polish (one pass)

Chosen with Jeremy: no typed writing in the game; P2 to P6; AI-drafted extra sentences are acceptable (a teacher reads them); Secure = right first time on two different days in two different activities; data note approved; retention default 90 days (my choice, since no number was given).

- **Memory and Secure** are in the engine (`recordAnswer`, `isDue`, `isSecure`, `playNext`). Pre-1.0 cards count as box 2 with a hashed spread (`lg` anchor day) so nothing falls due all at once. Merge is newest-wins per phrase with the earned parts (days, activities, Secure) kept by max/OR.
- **Content**: extra contexts (`ctx`) rotate by how often a phrase was asked; ladders and strength questions only for Feelings 1 to 8. All of it is checked by `check-content.mjs`. It is AI-drafted and unreviewed by a teacher: `content/REVIEW.md` lists it and the authors' doubts.
- **Server**: migration 0003; `answers.chosen`; `writing_spots`; the class table adds week rounds, met/secure/due and "often confused with"; export, overview, retention (`purgeArchived`, cron `scheduled` in `src/index.js`).
- **UI**: Play next, stone state, Meet the phrases (tests turn it off with `WW_NO_MEET`; harness `{ meet: true }`), Is this you?, labelled top bar, Phrase Book filters, round-end writing prompt, `?c=CODE` QR sign-in (QR drawn with the vendored MIT `qrcode-generator`).
- **Deferred on purpose**: pupil detail page, class focus, in-app review queue for AI content, soft-delete of classes, forced first password change, bulk account creation.
- **Unverified**: no real children, no real tablets, no real voice. The retention cron has only been tested by calling `purgeArchived` directly, not by Cloudflare's scheduler. Spacing intervals (1, 3, 7, 21 days) are a reasonable default, not tuned.

## 8.0 v0.8 built: UI/UX and the book friend

Chosen with Jeremy (scoping questions in chat): Continue + icon zone picker, first-time how-to cards, Check always visible, an RPG-lite companion, rewards synced to the pupil's account.

- Companion logic is pure and lives in engine.js (`companion`, `setPet`, `continueLevel`, STAGES, ACCESSORIES). The same sanitize/merge rules are in src/progress.js and public/js/net.js (`cleanPet`); test/server/server.test.mjs checks they agree. The stage is derived from cards, so only `progress.pet = { c, w, set }` is stored, in the existing progress JSON. No migration.
- Art: `A.companion` and `A.accessoryIcon` in art.js (SVG, no files). Screens: `companionScreen` in app.js.
- First-time how-to: `openHelp(kind, auto)`; tests turn it off with `window.WW_NO_HOWTO` (the harness does this unless `{ howto: true }`).
- Layout: `.screen.round` fixes the height at 100dvh on screens at least 520 px tall; the `.task` area scrolls.
- Doubts: the companion art is mine and untested with children. Accessory thresholds (30%) and stage thresholds are guesses. Nothing shows rewards improve learning; they are tied to first-try correct answers, never speed.

## 8. v0.7 built: "Show, not tell"

Decided with Jeremy (scoping questions in chat): a fuller zone with the new Tell/idiom/show and Which sense screens, an idiom "tell, then idiom, then show" ladder, and P4 to P6 plus a short-sentence Junior version for P2/P3. Sources he named: reedsy.com/blog/show-dont-tell and writershelpingwriters.net/show-dont-tell-help.

### 8.1 What exists
- Zones `show` (levels 23 to 28, ids `V1-01`..`V6-10`) and `showjr` (levels 29 to 31, ids `J1-01`..`J3-10`, `juniorOnly`). Both have `shows: true` in `content/meta.json`.
- Every Show item carries `fam` (feeling family, or `trait` on level 28), `use` (verb + something + the rest, `{his}` allowed), optional `idm` (idiom rung, Show It only) and optional `sense` (levels 26 and 31 tag every item).
- Distractors: other families in the same zone only (`distractors()` in engine.js). Match is safe because the checker allows one item per family per level (level 28, traits, has distinct meanings instead).
- New activities `rung` (Tell/Idiom/Show, two labels in Show Me or when the item has no idiom) and `senses`. Rotation: `levelQuestions` in engine.js, `rounds % 4`.
- Authoring: `content/levels/L23..L31.json` are the source of truth. A Python generator was used to write them (kept outside the repo); edit the JSON directly.
- Checker: `checkShowItem` and `countShowOrders` in scripts/check-content.mjs, with 16 self-test breaks.

### 8.2 Debts and doubts
- All 90 details, 40-odd idioms and the sense tags are unreviewed by a teacher. Read content/REVIEW.md first; notes mark the overlaps (surprise vs fear, touch vs tired).
- Show Me is 3 levels, not 6. Add levels by extending meta groups and the zone `last`.
- Whether showing a detail teaches better writing is untested. The game checks matching a detail to a feeling, not whether a child can write one.
- Junior classes start with two zones now (Words, Show Me); the 0.6.0 rule was Words only.

## 9. Working with Jeremy

- He is a teacher and developer in Singapore who builds small browser games on Cloudflare. He prefers a scoping interview in chat (three options plus a free-text field) before big changes, and a PDF guide regenerated after each feature.
- He likes bluntness: challenge assumptions first, tag confidence, lead with the uncomfortable truth, no flattery, and do not fold on pushback without new information. Final reports are a few plain sentences, then what was not verified, then assumptions.
- Past decisions: new zones for P4 to P6 (not deeper Feelings); P2/P3 get stronger single words, not idioms; Junior mode is a per-class teacher switch; Trailblazer unlock is per pupil; regular classes have all zones.
