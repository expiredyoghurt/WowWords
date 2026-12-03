# Wow Words: data note for the school

*For the teacher, the data protection contact and the principal. Written for version 1.0.0. This is a description of what the software does, not legal advice: your school's own data protection officer decides whether it meets your policy and the PDPA.*

## What a pupil's account holds
- **The first name a teacher typed** (for example "Mei" or "Mei T."). No surname, no photo, no email, no date of birth, no class register number.
- **A sign-in link to a class**, not a password. A child taps their name after a grown-up types the class code once on the tablet.
- **Progress**: which levels were played and stars; which phrases were won as cards; for each phrase a small memory (a box from 0 to 4, the last school day it was asked, the number of days it was right, which activities it was right in); counts of rounds; the choice of book friend colour and accessory; sound and calm settings.
- **Answers**: for every question answered in a signed-in round, the phrase, the activity, whether it was right first time, and (when wrong) which other phrase the child tapped.
- **Phrases a teacher saw in writing**, if the teacher records them, with the teacher's name and the date. Pupils see only a gold edge on the card.

## What it does not hold
No free text typed by children (there is no typing in the game). No audio, camera or location. No advertising or analytics scripts and no third-party requests from the pupil game. A pupil who taps **Just try it** sends nothing: that progress stays on the tablet.

## Who can see it
The teachers of that class and the admin. Pupils see only their own book. Teacher accounts are made by the admin.

## Where it is stored
In the school's own Cloudflare account: one Worker and one D1 database (SQLite). Nothing is sent anywhere else.

## How long it is kept
- A live class is kept until a teacher archives or deletes it.
- **An archived class is deleted automatically 90 days after it was archived**, with every pupil, answer and writing record in it. A weekly scheduled run does this. The number is the `RETENTION_DAYS` setting in `wrangler.jsonc`; set it to `0` to switch automatic deletion off. The admin page shows each archived class and the date it will be deleted, and has a "Run clean-up now" button.
- **90 days is the default chosen for v1.0.** It gives a term's end-of-year reports and parent queries time to settle. The school should change it if its own policy says otherwise.
- Restoring a class before the date cancels the deletion.

## Access and correction
- **Export**: a teacher can download everything held about one pupil as a JSON file (Pupils list, "Export").
- **Erase**: "Remove" deletes the pupil's progress, answers, rounds and writing records. This cannot be undone.
- The class table can be downloaded as a CSV file.

## Things the school should decide
1. Whether 90 days is right.
2. Who the admin is and who may be given teacher accounts.
3. Whether parents need to be told (a short notice can say: the game stores a first name and game progress for the class teacher, in the school's account, and is deleted 90 days after the class is archived).
4. Backups: Cloudflare D1 offers time-travel restore for a short window; backups outside D1 are not made by this software.

## What has not been checked
This software has not been reviewed by a security professional or tested on a real school network. The teacher password limits are in place, but a school should treat the admin password as it would any account holding pupil names.
