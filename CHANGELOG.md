# Changelog

Newest first.

## 1.0.0

Built from the 0.9, 0.10 and polish plans in one pass. No typed writing: the game stays tap-only for P2 to P6.

**0.9: honest data**
- New: **per-phrase memory**. Each phrase has a box (0 to 4), the last day it was asked, the days it was answered right first time and which activities it was right in. Spaced review uses intervals of 1, 3, 7 and 21 days (school days are calendar days in Singapore time). A card still means "met"; **Secure** means right first time on two separate days in two different activities, and once earned it stays.
- Changed: **Practise** weights phrases that are due, then never met, then the rest. Cards from before 1.0 count as box 2 with a small spread so they do not all fall due on one day.
- New: **Play next** on Home (review when five or more are due, otherwise the next level, otherwise Practise) and **Continue level** beside it. Stones show a due mark or a Secure star.
- New: the server keeps **what a pupil tapped when wrong** (`answers.chosen`) so the teacher heat map can say "often confused with". Progress rules now live in one file (the engine) and run on both the device and the server.
- Fixed: Calm mode was reset when a pupil signed in.

**0.10: use it**
- New content: **two extra contexts for every Feelings and Idioms phrase (levels 1 to 16)**, drafted by AI and checked by an automatic checker (`npm run check:content`). A teacher should read them (see `content/REVIEW.md`).
- New activities: **Mild to strong** (put three phrases of one feeling in order) and **Better or too much?** (which phrase fits how big the moment is). They come up every fourth round on Feelings levels 1 to 8.
- New: **Meet the phrases** before a level is played for the first time; a wrong tile now says what it means; **Take it to your book** at the end of a round (a phrase to use in real writing).
- New: teachers can mark a phrase as **spotted in writing**. It shows as a gold edge in the pupil's Phrase Book, and three of them unlock the **pen** for the book friend.

**Polish**
- Top-bar buttons have short labels; "Is this you?" with the book friend when a pupil who has played before taps a name; Phrase Book filters (All, Secure, Review, Not met).

**Teacher and admin**
- Class table: rounds this week, phrases met, Secure and due per pupil; heat map shows what a phrase is often confused with and counts per activity; spotted-in-writing list; CSV export; per-pupil data export.
- Admin: overview and a **retention rule**: a class archived for more than **90 days** (`RETENTION_DAYS`, 0 turns it off) is deleted with all its data by a weekly scheduled run.

## 0.8.0

- New: **Continue** button on Home, above the stones. It goes to the first open level in the current zone with no stars (through the Learn card), then to the lowest-starred level (straight into a round). It disappears when every level in the zone has 3 stars, and Practise becomes the main button.
- New: **icon zone picker**. Each zone button has an icon and its label, in a grid that fits five zones on a phone.
- New: **first-time how-to card**. The first time an activity appears, the How to play sheet opens by itself with Got it (read aloud in a Junior class). It is marked seen as soon as it is closed and never opens by itself again. The `?` button still works.
- Changed: **Check and Next stay on screen** on phones and tablets that are at least 520 px tall. The question scrolls inside its own area. Short landscape screens scroll the whole page as before.
- New: **My book friend** (the RPG-lite companion). A book character in the top-left of Home.
  - Its stage comes from the cards won (no score is stored): Notebook 0, Sketchbook 15, Storybook 45, Big Book 100, Golden Book 180, Great Book 260.
  - Each zone gives an accessory at 30% of its cards (heart glow, speech bubble, wings, glasses, lantern), which turns gold at every card in the zone.
  - The pupil picks one of four colours and wears one accessory. Both sync with the account.
  - The Round done screen says when it grew or when an accessory unlocked.
  - Calm mode shows it still. No leaderboards, and the teacher table does not show it.
- Sync: the colour and worn accessory live inside the existing progress record. **No database migration.** The server and the device apply the same rules (an accessory counts only once its zone has the cards; a choice made on a device wins over an unset one).
- Tests: stage thresholds, accessory unlocks, Continue rules, device and server agreement on the pet, and screens for Continue, the picker, the how-to card, the book friend and the growth message. The audit ignores targets scrolled out of view in the question area.

## 0.7.0

Show, not tell.

- New: **Show It** zone (P4 to P6), 6 levels of 10 details that show a feeling or trait instead of telling it: Body Language, Face and Voice, Action, Senses, Setting and Weather, Small Details. Written for this game; the two sources you named (Reedsy and Writers Helping Writers) shaped the teaching, not the wording.
- New: **Show Me** zone (P2/P3), 3 levels of 10 short details: My Body, What I Do, See and Hear. Shown to Junior classes only, from the start, beside Words.
- New activity **Tell, idiom or show?**: the same moment written as a tell, an idiom and a show (Show Me: tell and show). The pupil labels each sentence. It is the "tell, then idiom, then show" ladder.
- New activity **Which sense?** on the senses levels (26 and 31): the detail is picked out and the pupil names the sense it uses.
- Show zones keep Swap it, Match, Fits the scene, Build it and Story order. Later rounds end with Fits the scene, Build it, Tell/idiom/show, or Which sense (senses levels). No Less is more here.
- Wrong tiles in the Show zones always come from a different feeling family (fearful, happy, angry, low, sleepy, surprised, cold, hungry, curious, hot), and every Match has one item per family, so two answers cannot both fit by construction. Body details can still overlap in life; see content/REVIEW.md.
- Phrase Book cards for Show details show the Tell / Idiom / Show ladder.
- A Junior class now starts with Words and Show Me. Trailblazer unlocks Feelings, Idioms and Show It. Regular classes see Feelings, Idioms, Words and Show It.
- Teacher page: Show It columns for regular classes, Show Me columns for Junior classes (each type adds the other once played).
- Server, sync and checker accept levels 1 to 31, ids starting with V and J, and the kinds `rung` and `senses`. Show-zone checks: one feeling family per level, build shape (name, verb, something, the rest) with one valid order, scene never gives the feeling word away, Show Me length limits, idiom and sense rules.
- Zone buttons sit two to a row on a phone.
- No database change.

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
