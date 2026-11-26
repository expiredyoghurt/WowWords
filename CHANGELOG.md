# Changelog

Newest first.

## 0.6.0

Trailblazer badge for Junior classes.

- New: a Junior pupil who finishes all six Words levels earns the **Trailblazer** badge (gold rosette). A celebration card shows on that round's end screen, and the badge sits on their Home screen from then on.
- New: the unlock is per pupil. Only the pupil who earns Trailblazer sees Feelings and Idioms as well (normal zone picker); classmates still see Words only.
- Changed: regular (non-Junior) classes now have **all three zones**, Feelings, Idioms and Words. Words was Junior-only before.
- "All six levels" means each Words level finished once with at least 1 star. To ask for more (for example 2 stars on every level), change `AHEAD_STARS` in `public/js/engine.js` and in `src/classes.js`.
- Teacher page: a Trailblazer star beside the pupil's name; a Junior class table adds Feelings and Idioms columns, and a regular class table adds Words columns, once any pupil has played those levels.
- No database change.

## 0.5.0

Junior mode for P2/P3.

- New: **Words** zone, 6 levels of 10 single words (60 words): Size and Things, Feeling Words, Looks and Feels, Moving, Speaking, Eating and Looking. Swap, Match, Scene, Build and Story, with short sentences. Written for this game, so there is no source list behind them.
- New: a per-class **Junior mode** switch on the teacher's class page (database migration `0002_junior.sql`, off by default). A Junior class sees only the Words zone. Every question is read aloud automatically, tapping a tile reads it aloud, and buttons and text are bigger. Less is more is replaced by another Swap.
- Teacher page: Junior classes show Words columns and the heat map for the Words levels; other classes are unchanged. A "Junior" badge marks the class in the list.
- Server and sync accept levels 1 to 22 and ids starting with `W`.
- Checker: Words items must have a short swap sentence (14 words), scene sentences (11) and build sentence (8). Less is more paragraphs are not required for the Words zone.
- Apply the migration before deploying: `npx wrangler d1 migrations apply wow-words --remote`.

## 0.4.0

More words: a second zone.

- New: **Idioms** zone, 8 levels of 10 idioms (80 new phrases), with the same six activities, Phrase Book cards, stories and Less-is-more paragraphs. The game now has 160 phrases.
- New: a zone picker (Feelings / Idioms) on the home screen. Each zone opens on its own and its levels open one at a time. The choice is remembered on that device only.
- Practise only includes a zone's phrases after the pupil has finished that zone's first level, so a new zone never tests phrases not yet met.
- Teacher page: the progress table is split into Feelings and Idioms columns, and the heat map names the zone.
- Server and sync accept levels 1 to 16 and ids starting with `I`. No database change; existing Feelings progress is untouched.
- Checker: idioms are verified against the headword list only. The idiom guide itself was not among the extracted PDF text, so those 80 headwords are not checked against the original document.
- Not in this release: P2/P3 Junior mode (planned for 0.5.0).

## 0.3.1

- Fixed: the teacher page's **Teachers** button showed the text "[object PointerEvent]" at the top of the page. A click was being passed in as the one-time password message. It was in the page since 0.1.0 and was found while taking screenshots for the guide.
- New: a PDF guide for admins, teachers and pupils (`docs/Wow-Words-Guide.pdf`), made from screenshots of the real game running against the real server code.

## 0.3.0

First-minute improvements, all aimed at "knowing what to do".

- **Help (`?`) button** in every question. Opens a sheet with a three-step demo for that activity (the active step lights up in turn, with a pointing hand). Closes with "Got it" or Escape; the question behind is switched off while it is open. With Calm or reduced motion the steps are shown still.
- **Glow nudge**: after 8 seconds with no tap, the thing to tap pulses (plain words, then tiles, then Check). It clears on the next tap. It never glows on the right answer, only on the controls.
- **Hint on try two** (after the first miss): Swap it and Fits the scene show the right phrase's meaning; Build it and Story order keep the pieces that are right so far (at least the first piece) and put the rest back. Match and Less is more have no extra hint. The miss is counted before the hint, so a hinted answer never earns a card and shows in the teacher's missed list.
- **Walking-dictionary mascot** (an original SVG character, four poses) on Welcome, the Learn card and the end of a round. Never during a question. Hidden by Calm.
- Tap-to-hear: the speaker button beside every instruction already existed in 0.1.0 and stays. It is hidden on a device with no British voice.

## 0.2.0

Adds the sixth activity, **Less is more**.

- Three sentences, each wearing a phrase. The child taps the two phrases that do not belong; the plain words show in their place. The phrase for the event stays. Tap again to put one back.
- Appears as the last question of repeat rounds, one round in three (Fits the scene, Build it, Less is more in turn). Never in a level's first round, which keeps the five original activities.
- 16 paragraphs, two for each level. Only the event phrase counts for the card and the teacher's missed-phrase list; the other two phrases are not tested.
- Checker: 6 new rules (cue words, distinct items, plain wording leaves no phrase, and more) and 6 new deliberate-break proofs. `content/REVIEW.md` lists every paragraph.
- Teacher pages and the server accept the new activity kind. No database change.

## 0.1.0

First release. Feelings zone: 8 levels, 10 phrases each, 80 phrases.

- Five tap-only activities: Swap it, Match, Fits the scene, Build it, Story order.
- Phrase Book: a card is won for each phrase answered right first time. Practise round leans towards missed phrases. "Use it wisely" cards after levels 2 and 5.
- Classes from the first release (class code once, then tap your name; no passwords). Separate D1 database from Dialogue Dash Junior.
- Teacher page: pupil by level with stars, last played, the three most-missed phrases, and a class heat map.
- Content checker (`scripts/check-content.mjs`) with a built-in self-test that breaks the content on purpose 12 ways and confirms each is caught. `content/REVIEW.md` lists all 80 phrases for a human read.
- Source guide typo: the guide reads "pain the neck"; the game uses "pain in the neck" (item F7-09, recorded as `srcText`).
- Fixed during build: Next after a Match skipped the following question (the button fired twice).
