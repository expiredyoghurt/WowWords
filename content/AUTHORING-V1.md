# Authoring guide for the v1.0 extra content (read this first)

You are writing classroom content for Wow Words, a vocabulary game for Singapore Primary 4 to 6 pupils (ages 10 to 12).
Every sentence is read by a child, so it must be clear, kind, safe and British English (colour, favourite, realise, neighbour).
Setting: Singapore. Use names like Hui Min, Priya, Ravi, Mei, Kai, Aisyah, Jia Hao, Farid, Daniel, Nora, Raj, Su Lin, Wei Jie, Zara, Jun Hao, Mei Ling, Arjun, Siti, Ethan, Rina.
Settings: school canteen, recess, PE lesson, CCA, school hall, library, void deck, hawker centre, MRT, bus, HDB home, playground, pool, East Coast Park, Chinese New Year, Hari Raya, Deepavali, National Day, tuition, swimming lessons, grandparents' house, market, zoo, science centre.
Avoid: blood, death, weapons, drink, romance, crime, insults, anything frightening beyond a mild scare, brand names.
Use curly quotes and apostrophes only: “ ” ’  (never " or ').

## Commands
- `node scripts/show-level.mjs 3` prints the items of level 3 with their phrase, forms, meaning, the exact `use` text and the base sentences.
- Check your file as you go: `node scripts/check-ctx.mjs <your file>`. Keep fixing until it prints `ok`.
- Do NOT run `npm test`, `build-items`, or edit any file other than your own output file(s). Other people are writing other files at the same time.

## A. Extra contexts (files content/ctx/L<level>.json)
Each of the 10 phrases in a level gets TWO NEW contexts, each a different situation from the base sentences and from each other.
File shape:
{ "level": 3, "items": [ { "n": 1, "ctx": [ { "sw": "...", "sc": "...", "b": "..." }, { "sw": "...", "sc": "...", "b": "..." } ] }, ... n = 1..10 ] }
- sw (Swap it): one sentence with the plain, everyday words wrapped in {{double braces}}, e.g. `Kai {{was very happy}} when his team won the relay.` The phrase replaces exactly those plain words, so the sentence must read correctly with the item's `use` text in their place. Do not put the phrase in sw.
- sc (Fits the scene): exactly TWO sentences. The first sets the scene. The second ends with the subject and the blank: `Mei ___.` / `He ___.` / `She ___.` The blank is filled by the `use` text. The scene must make the phrase the natural fit but must NOT contain the phrase itself, and should not hand over the meaning in a single obvious word.
- b (Build it): the sentence cut into 4 to 7 chunks with | between them, at most 12 words. Shape: `Subject|was|PHRASE|at|the park.` The first chunk is the subject, the last chunk ends the sentence with a full stop, the phrase (one of the item's `forms`) stays whole in ONE chunk, only the first chunk starts with a capital (except I), and exactly one order of the middle chunks must be sensible. Allowed middle patterns: [was/were/had/felt/looked/seemed/began/got]? then the phrase chunk, then optionally: `when|he` (connective then pronoun) OR one preposition chunk (at, in, on, with, after, before, during, for, from, by, to). Copy the pattern of the base `b`.
- Each of the three texts, with the item's `use` filled in, must contain the phrase (one of `forms`) EXACTLY once.
- If the item's use text contains {his}, the subject must match the item's g (f = girl, m = boy). Otherwise any name is fine, but pronouns in sc must match the name.
- Chatty items (register=chatty): the phrase may only appear inside dialogue marks “ ”, in all three texts. Look at their base sentences and copy that approach.
- Write 10 to 14 words for sw, 12 to 22 words for sc. Make the three contexts of one phrase (base + two new) feel different: change the person, place, and trigger. Do not reuse a five-word run from the base sentences or from your other context.
- Keep meaning right: the new context must truly suit this phrase's meaning (check `means`), and a different phrase from the same level should NOT also fit the blank equally well.

## B. Mild to strong ladders (file content/ladders.json) — Feelings levels 1 to 8 only
{ "ladders": [ { "id": "LD1-1", "level": 1, "items": ["F1-06","F1-08","F1-02"], "reason": "..." }, ... ] }
- Exactly three phrases from the SAME level, ordered MILDEST first to STRONGEST last. Use item ids (e.g. F3-04). At least 2 ladders per level (aim for 2, or 3 where the level has a clear scale). Do not use chatty phrases. A phrase may appear in only one ladder.
- reason: one or two sentences saying why they go in that order, for a teacher and for the pupil to read (at least 6 words), e.g. `Pleased is calm, over the moon is bursting, dizzy with delight is the biggest.` Only describe real differences in strength; if a level's phrases are not truly different in strength, choose the three where the difference is clearest and say what the difference is.

## C. Better or too much? questions (file content/strength.json) — Feelings levels 1 to 8 only
{ "questions": [ { "id": "SG1-1", "level": 1, "g": "m", "text": "Kai’s sister gave him a small sticker. He ___.", "fits": "mild", "options": [ {"item":"F1-06","right":true}, {"item":"F1-08"} ], "why": "..." }, ... ] }
- text: exactly TWO sentences, the second ends with the subject and the blank (as in sc above). g = f or m, used for {his} inside the phrases.
- Two options, both phrases from the SAME level and the same feeling, both grammatically correct in the blank. Exactly one is right (`"right": true`) because its STRENGTH matches the moment: either the moment is small and the right phrase is the milder one (`"fits": "mild"`), or the moment is big and the right phrase is the stronger one (`"fits": "strong"`). The other phrase is too strong or too weak for the moment.
- At least 3 questions per level (aim for 4), a mix of "mild" and "strong". Do not use chatty phrases. Use each item as the right answer at most once.
- why: one sentence explaining the strength (at least 6 words), e.g. `A small sticker is a small joy, so in high spirits fits better than in seventh heaven.`
- A wrong option must be a real phrase from the level that a child could plausibly choose, not a silly one.
- Do not mention either phrase inside the text.

Return a short summary (3 to 6 lines) and list any phrase you are unsure about, with the reason. Also append those doubts to content/ctx/NOTES-<yourfile>.txt so a teacher can read them.
