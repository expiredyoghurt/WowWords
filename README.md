# Wow Words 1.0.0

A tap-only vocabulary game for Singapore P2 to P6. Pupils swap plain words for better phrases, match phrases to meanings, fit phrases to scenes, build sentences from chunks and put short stories in order. Five zones: Feelings, Idioms, Words and Show It (every class), and Show Me (Junior P2/P3 classes only). A Junior class starts with Words and Show Me, and each pupil unlocks the rest with the Trailblazer badge. 31 levels, 310 items, a book friend that grows with the cards, and eight activities (Less is more, where a child keeps one phrase; and in the Show zones Tell, idiom or show? and Which sense?).

This is practice with phrases. It has not been tested on children, and nothing here shows that it improves writing.

## Run it

```
npm install          # jsdom, pixelmatch, pngjs only
npm run serve        # http://127.0.0.1:8080 (or the port it prints); add ?seed=7 for a repeatable game
```

The game is plain static files in `public/` (classic scripts, no build step). It also works opened straight from the folder. Guest play ("Just try it") never makes a network request.

## Test it

```
npm test
```

Runs, in order: item build, content check, content-check self-test (12 deliberate breaks, all must be caught), engine, server (real Worker code over an SQLite stand-in for D1), UI in jsdom, and the visual suite.

- Do **not** `npm i playwright`. The visual suite uses the Playwright and Chromium already installed on the machine. A second copy will not find the browser.
- Visual baselines live in `test/visual/baselines`. After a deliberate design change: `npm run test:visual:update`.
- `npm run test:version` checks one version in package.json, sw.js, app.js, src/version.js and the top CHANGELOG entry. Bump all five together.

## Deploy (Cloudflare Workers with static assets)

```
npx wrangler d1 create wow-words                      # paste the database_id into wrangler.jsonc
npx wrangler d1 migrations apply wow-words --remote
npx wrangler secret put teacher_user
npx wrangler secret put teacher_password
npx wrangler secret put session_secret                # optional, random string
npx wrangler deploy
```

This uses its own D1 database, not Dialogue Dash Junior's. Teachers sign in at `/teacher.html`, make a class, paste names, and print the class code card. Children type the code once, then tap their name.

Free-tier D1 limits (5M reads and 100k writes a day) are far above a school's use; check Cloudflare's current pricing page before a large rollout.

## Settings

`RETENTION_DAYS` in `wrangler.jsonc` (default `"90"`): an archived class is deleted this many days after it was archived, by a weekly cron (`triggers.crons`). `0` turns it off. The data note for schools is `docs/DATA-NOTE.md`.

Migration `0003_v1.sql` adds `answers.chosen`, `writing_spots` and `classes.archived_at`. Run `npx wrangler d1 migrations apply wow-words --remote` before deploying 1.0.

## Content


`content/levels/L1.json` to `L31.json` and `content/meta.json` are the source, with `content/ctx/L*.json` (two extra contexts per Feelings and Idioms phrase), `content/ladders.json` and `content/strength.json` (see `content/AUTHORING-V1.md`). `npm run build:items` makes `content/items.json` and `public/js/items-data.js`. `npm run check:content` is an independent checker. `content/REVIEW.md` lists every phrase for a human read; entries marked CHECK are doubts to settle.

The build-order check is a heuristic: it confirms a role grammar leaves exactly one sensible order. It is not a grammar parser.

## Source note

The phrases come from three WritingSamurai vocabulary guides supplied by the project owner, who states he has permission to use them. Each item records its guide and entry number in `source`. No credit appears in the game.
