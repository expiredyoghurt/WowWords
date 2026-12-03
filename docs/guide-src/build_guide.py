from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Image, Table, TableStyle,
                                PageBreak, KeepTogether, Preformatted, NextPageTemplate)
from PIL import Image as PI

IMG = 'img/'
INK = colors.HexColor('#1F2A44'); SUN = colors.HexColor('#FFD23F'); CREAM = colors.HexColor('#FFF8E7'); SKY = colors.HexColor('#CFE8FF')
BLUE = colors.HexColor('#1D6FD8'); GREY = colors.HexColor('#EEF1F7'); CORAL = colors.HexColor('#FFE3DF'); MINT = colors.HexColor('#DDF6EA')
VERSION = '1.0.0'
W, H = A4; M = 18 * mm; CW = W - 2 * M

def st(name, **kw):
    base = dict(fontName='Helvetica', fontSize=10.5, leading=15, textColor=INK, spaceAfter=6)
    base.update(kw); return ParagraphStyle(name, **base)
BODY = st('body'); SMALL = st('small', fontSize=8.5, leading=11, textColor=colors.HexColor('#5B6580'), spaceAfter=3)
CAP = st('cap', fontSize=8.5, leading=11, alignment=TA_CENTER, textColor=colors.HexColor('#5B6580'), spaceAfter=0)
H1 = st('h1', fontName='Helvetica-Bold', fontSize=22, leading=26, spaceAfter=10, spaceBefore=0)
H2 = st('h2', fontName='Helvetica-Bold', fontSize=14, leading=18, spaceBefore=10, spaceAfter=5)
H3 = st('h3', fontName='Helvetica-Bold', fontSize=11, leading=15, spaceBefore=6, spaceAfter=3)
BUL = st('bul', leftIndent=14, bulletIndent=3, spaceAfter=3)
BIG = st('big', fontSize=15, leading=21, spaceAfter=8)
BIGH = st('bigh', fontName='Helvetica-Bold', fontSize=26, leading=30, spaceAfter=10)
CODE = ParagraphStyle('code', fontName='Courier', fontSize=8.8, leading=12, textColor=INK, backColor=GREY, borderPadding=(6, 6, 6, 6), spaceBefore=4, spaceAfter=10, leftIndent=6, rightIndent=6)

def P(t, s=BODY): return Paragraph(t, s)
def B(items, s=BUL): return [Paragraph(i, s, bulletText='•') for i in items]
def N(items, s=BUL): return [Paragraph(i, s, bulletText=f'{k}.') for k, i in enumerate(items, 1)]
def code(t): return Preformatted(t, CODE)
def img(name, width):
    w, h = PI.open(IMG + name + '.jpg').size
    return Image(IMG + name + '.jpg', width=width, height=width * h / w)
def shot(name, width, caption=None):
    items = [img(name, width)]
    if caption: items += [Spacer(1, 2), P(caption, CAP)]
    t = Table([[items]], colWidths=[width + 4])
    t.setStyle(TableStyle([('BOX', (0, 0), (-1, -1), 0.6, colors.HexColor('#C9D1E3')), ('LEFTPADDING', (0, 0), (-1, -1), 2), ('RIGHTPADDING', (0, 0), (-1, -1), 2), ('TOPPADDING', (0, 0), (-1, -1), 2), ('BOTTOMPADDING', (0, 0), (-1, -1), 4)]))
    return t
def phones(items, width=50 * mm):
    cells = [[shot(n, width, c) for n, c in items]]
    t = Table(cells, colWidths=[CW / len(items)] * len(items))
    t.setStyle(TableStyle([('ALIGN', (0, 0), (-1, -1), 'CENTER'), ('VALIGN', (0, 0), (-1, -1), 'TOP')]))
    return t
def callout(title, lines, bg=SKY):
    inner = [P('<b>%s</b>' % title, st('ct', spaceAfter=3))] + [P(l, st('cl', spaceAfter=3)) for l in lines]
    t = Table([[inner]], colWidths=[CW])
    t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), bg), ('BOX', (0, 0), (-1, -1), 0.8, INK), ('LEFTPADDING', (0, 0), (-1, -1), 10), ('RIGHTPADDING', (0, 0), (-1, -1), 10), ('TOPPADDING', (0, 0), (-1, -1), 8), ('BOTTOMPADDING', (0, 0), (-1, -1), 6)]))
    return [t, Spacer(1, 8)]
def table(rows, widths, head=True):
    data = [[P(c, st('tc', fontSize=9.2, leading=12.5, spaceAfter=0)) if isinstance(c, str) else c for c in r] for r in rows]
    t = Table(data, colWidths=widths, repeatRows=1 if head else 0)
    style = [('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#C9D1E3')), ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 4)]
    if head: style += [('BACKGROUND', (0, 0), (-1, 0), SKY)]
    t.setStyle(TableStyle(style)); return t

def on_page(c, d):
    c.saveState()
    c.setFont('Helvetica', 8); c.setFillColor(colors.HexColor('#5B6580'))
    c.drawString(M, 10 * mm, 'Wow Words %s  -  Guide for admins, teachers and pupils' % VERSION)
    c.drawRightString(W - M, 10 * mm, 'Page %d' % d.page)
    c.setStrokeColor(SUN); c.setLineWidth(2); c.line(M, H - 12 * mm, W - M, H - 12 * mm)
    c.restoreState()
def on_cover(c, d):
    c.saveState(); c.setFillColor(CREAM); c.rect(0, 0, W, H, stroke=0, fill=1); c.setFillColor(SUN); c.rect(0, H - 30 * mm, W, 30 * mm, stroke=0, fill=1); c.restoreState()
def on_pupil(c, d):
    c.saveState(); c.setFillColor(CREAM); c.rect(0, 0, W, H, stroke=0, fill=1); c.restoreState(); on_page(c, d)

doc = BaseDocTemplate('Wow-Words-Guide.pdf', pagesize=A4, leftMargin=M, rightMargin=M, topMargin=20 * mm, bottomMargin=18 * mm,
                      title='Wow Words guide for admins, teachers and pupils', author='Wow Words', subject='Version ' + VERSION)
fr = Frame(M, 18 * mm, CW, H - 38 * mm, id='f', leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
doc.addPageTemplates([PageTemplate('cover', [fr], onPage=on_cover), PageTemplate('main', [fr], onPage=on_page), PageTemplate('pupil', [fr], onPage=on_pupil)])
S = []

# ---------------- cover ----------------
S += [Spacer(1, 38 * mm), P('Wow Words', st('t', fontName='Helvetica-Bold', fontSize=44, leading=50, spaceAfter=4)),
      P('A guide for admins, teachers and pupils', st('t2', fontSize=18, leading=24, spaceAfter=18)),
      P('Version %s' % VERSION, st('t3', fontSize=12, spaceAfter=24)),
      phones([('p-home', 'Home'), ('p-act-swap', 'Swap it'), ('p-end', 'Round done')], 52 * mm), Spacer(1, 14),
      P('Wow Words is a tap-only vocabulary game for Primary 2 to 6. Pupils meet feeling phrases such as "over the moon", idioms such as "a piece of cake", and single words such as "enormous", and practise choosing them for the right moment.', BODY),
      P('Screenshots in this guide are from the real game running against the real server code, with a made-up class of 12 pupils.', SMALL),
      NextPageTemplate('main'), PageBreak()]

# ---------------- start here ----------------
S += [P('Start here', H1),
      P('Pick your part. Each part stands on its own.', BODY),
      table([['Who', 'Read', 'Pages'],
             ['<b>Admin</b> (puts the game online, makes teacher accounts)', 'Part 1', '{ADMIN}'],
             ['<b>Teacher</b> (makes a class, reads progress)', 'Part 2', '{TEACHER}'],
             ['<b>Pupil</b> (and the grown-up helping them)', 'Part 3 and the pupil card', '{PUPIL}']], [70 * mm, 60 * mm, CW - 130 * mm]),
      Spacer(1, 10)]
S += callout('What the game is, and is not', [
    'It is practice in choosing and using 310 items in five zones: <b>Feelings</b> (80 feeling phrases, 8 levels), <b>Idioms</b> (80 idioms, 8 levels), <b>Words</b> (60 stronger single words for P2 and P3, 6 levels), <b>Show It</b> (60 details that show a feeling or a trait, for P4 to P6, 6 levels) and <b>Show Me</b> (30 short details for P2 and P3, 3 levels). Every question is answered by tapping.',
    'It has <b>not</b> been tested with children, and nothing here shows that it improves writing. Treat the teacher page as a prompt for your own judgement, not as a marker.',
    'The Feelings phrases come from three vocabulary guides supplied by the project owner. The Idioms and Words items were written for this game and are not checked against any source list. A teacher should read every item in <font face="Courier">content/REVIEW.md</font> before pupils use it.',
    'Version 1.0 adds <b>two extra sentences for every Feelings and Idioms phrase</b>, 18 "Mild to strong" ladders and 32 "Better or too much?" questions. An AI drafted them and an automatic checker enforces their shape. <b>No teacher has read them yet.</b> They are listed in REVIEW.md with the drafter\'s own doubts.'], CORAL)
S += [P('What is new in 1.0', H2)]
S += B(['<b>The game remembers each phrase.</b> A phrase comes back for review after 1, 3, 7 and then 21 days if it keeps being right. A card still means a pupil has <i>met</i> a phrase. <b>Secure</b> means right first time on two different days in two different activities. Secure is never taken away.',
        '<b>Play next</b> on Home picks for the pupil: a review when five or more phrases are due, otherwise the next level.',
        '<b>Use it:</b> two new activities (Mild to strong, Better or too much?), a <b>Meet the phrases</b> screen the first time a level is played, a wrong tile now says what it means, and each round ends with <b>Take it to your book</b>: a phrase to try in real handwriting. Teachers record phrases spotted in writing.',
        '<b>Teacher page:</b> this week at a glance, a table that says who may need a look, a heat map that greys out thin data and says what a phrase is often confused with, a Teach this card for the board, CSV and per-pupil export, a QR on the class card.',
        '<b>Data:</b> archived classes are deleted automatically after 90 days (the admin can change it). See the data note, page {DATANOTE}.'])
S += [PageBreak()]
S += [P('The activities', H2),
      table([['Activity', 'What a pupil does'],
             ['Swap it', 'Taps the plain words in a sentence, then picks a better phrase to replace them.'],
             ['Match', 'Taps a phrase, then taps its meaning. Four pairs.'],
             ['Fits the scene', 'Picks the phrase that fits a gap in a sentence.'],
             ['Build it', 'Taps chunks into order to make a sentence.'],
             ['Story order', 'Taps three sentences into the order they happened.'],
             ['Less is more', 'Three sentences each wear a phrase. Takes out the extras, keeps the one that fits the real event.'],
             ['Tell, idiom or show?', 'Show zones only. The same moment is written two or three ways. Taps Tell, Idiom or Show for each sentence.'],
             ['Which sense?', 'Show zones only. Taps the sense (sight, sound, smell, touch, taste) that a detail uses. Senses levels only.'],
             ['Mild to strong', 'New in 1.0. Feelings levels 1 to 8. Three phrases for one feeling; taps them from mild to strong.'],
             ['Better or too much?', 'New in 1.0. Feelings levels 1 to 8. Two phrases for one moment; taps the one that is the right size.']], [38 * mm, CW - 38 * mm]),
      Spacer(1, 8),
      P('A level\'s first round uses the first five. After that, the last question rotates between Fits the scene, Build it and Less is more (on Feelings levels 1 to 8, every fourth round ends with Mild to strong or Better or too much? instead; in the Words zone, Less is more is replaced by another Swap it). In the two Show zones the last question rotates between Fits the scene, Build it, Tell, idiom or show? and, on the senses levels, Which sense? (Fits the scene again on the other levels); there is no Less is more. Children never type, so there is no spelling to get wrong.', BODY),
      PageBreak()]

# ---------------- part 1 admin ----------------
S += [P('Part 1: Admin', H1),
      P('For the person who puts Wow Words online and looks after teacher accounts. You need a Cloudflare account (the free plan is enough to start), Node.js on your computer, and the Wow Words zip.', BODY),
      P('1.1 Put it online', H2),
      P('Unzip the folder, open a terminal in it, and run these in order. Each command is one line.', BODY),
      code('npm install\nnpx wrangler login\nnpx wrangler d1 create wow-words'),
      P('The last command prints a <b>database_id</b>. Open <font face="Courier">wrangler.jsonc</font> and replace <font face="Courier">REPLACE_WITH_YOUR_D1_DATABASE_ID</font> with it. Then:', BODY),
      code('npx wrangler d1 migrations apply wow-words --remote\nnpx wrangler secret put teacher_user\nnpx wrangler secret put teacher_password\nnpx wrangler secret put session_secret\nnpx wrangler deploy'),
      P('<b>teacher_user</b> and <b>teacher_password</b> are your admin sign-in. Choose a long password. <b>session_secret</b> is optional: any long random string that signs sign-in tokens. When the deploy finishes it prints the address of your site.', BODY),
      P('Wow Words uses its own database. It does not share data with any other game.', BODY),
      P('Do not install Playwright to "make tests work". The visual tests use the copy already on the machine. This only matters if you run <font face="Courier">npm test</font>.', SMALL),
      P('1.2 Sign in and make teacher accounts', H2),
      P('Open <font face="Courier">your-site/teacher.html</font> and sign in with the admin user and password you set. As admin you also see a <b>Teachers</b> button.', BODY),
      shot('t-login', 120 * mm, 'The teacher sign-in page.'), Spacer(1, 6)]
S += [P('To make an account: Teachers, type a name and a lowercase username, tap Create. The new password is shown <b>once</b>. Copy it before leaving the page, and give it to the teacher in person or by a private message.', BODY),
      shot('t-teachers', 150 * mm, 'Teacher accounts. Tick the classes a teacher can run, then Save classes.'), Spacer(1, 6),
      P('1.3 Everyday admin tasks', H2),
      table([['I want to...', 'Do this'],
             ['Give a teacher access to a class', 'Teachers, tick the class under that teacher, Save classes.'],
             ['Reset a forgotten password', 'Teachers, New password. Share the one-time password.'],
             ['Stop a teacher signing in', 'Teachers, Switch off. Switch on again later. Delete removes the account.'],
             ['Back up the data', '<font face="Courier">npx wrangler d1 export wow-words --remote --output backup.sql</font>'],
             ['Install a new version', 'Unzip it, run <font face="Courier">npx wrangler deploy</font>. If its CHANGELOG says there is a database change, run <font face="Courier">npx wrangler d1 migrations apply wow-words --remote</font> first. Version 1.0.0 adds <font face="Courier">0003_v1.sql</font> (run the migrations command before you deploy) and a weekly schedule (a cron trigger in wrangler.jsonc). Versions 0.5.0 and later include one database change, <font face="Courier">0002_junior.sql</font>, so run the migrations command when you move up from an older version. 0.8.0 itself adds none.'],
             ['Change your own password', 'Password, in the top bar.']], [52 * mm, CW - 52 * mm]),
      Spacer(1, 8)]
S += [P('1.4 What is stored, and what to tell your school', H2)]
S += B(['A class name, a class code, and each pupil\'s name <b>exactly as the teacher typed it</b>. Use first names or "Mei T.", not full names.',
        'For each pupil: which levels are done, stars, phrase cards won, a small memory for each phrase (box, last day asked, days right, Secure), and for every question answered, which phrase it was, whether it was right first time, which wrong phrase was tapped, and when. Phrases a teacher saw in writing are stored with the teacher\'s name.',
        'No email addresses, no passwords for pupils, no advertising or tracking scripts. Guest play ("Just try it") stores progress only on that device and sends nothing.',
        'Teachers see only their own classes. The admin sees all of them.',
        '<b>Retention.</b> A class archived for more than <b>90 days</b> is deleted for good, with every pupil record in it, by a weekly scheduled run. 90 days is the default I chose for 1.0 because no number was given; change <font face="Courier">RETENTION_DAYS</font> in wrangler.jsonc (0 switches it off). The admin Classes page lists archived classes with their deletion date and has a Run clean-up now button.',
        '<b>Export and erase.</b> On a class page, Export downloads everything held about one pupil; Remove erases it. The data note for your school is on page {DATANOTE}.'])
S += callout('Honest limits', [
    'Pupils sign in with the class code and by tapping a name. There is <b>no password</b>, so a child who knows the code could tap another child\'s name. This was chosen on purpose for speed with P4 to P6. If that matters in your school, give out the code in class and use <b>New code</b> (page {NEWCODE}) when it spreads.',
    'Whether this meets your school\'s data and privacy rules is a question for your school. This guide is not legal advice.',
    'Cloudflare\'s free-plan limits and prices change. A school class is very small, but check Cloudflare\'s current pricing page before a large rollout.'], CORAL)
S += [P('1.5 If something is wrong', H2),
      table([['What you see', 'Try'],
             ['Teacher sign-in says it cannot sign in', 'Check the username and password in the admin step. Re-run <font face="Courier">npx wrangler secret put teacher_password</font> to set it again, then sign in.'],
             ['"Could not reach the server"', 'Check the device\'s internet. Pupil rounds are kept on the device and sent when it is back online.'],
             ['A child sees "New code needed"', 'The class code changed or the class was archived. Give them the current code card.'],
             ['The game looks old after an update', 'Close the tab and open it again. The game is cached on the device and refreshes on the next visit.'],
             ['Deploy fails about the database', 'The <font face="Courier">database_id</font> in <font face="Courier">wrangler.jsonc</font> is still the placeholder, or migrations were not applied.']], [55 * mm, CW - 55 * mm]),
      PageBreak()]

# ---------------- part 2 teacher ----------------
S += [P('Part 2: Teacher', H1),
      P('For the teacher who runs a class: make it, add the pupils, hand out the code, and read how it is going.', BODY),
      P('2.1 Sign in and make a class', H2),
      P('Go to <font face="Courier">your-site/teacher.html</font> and sign in with the username and password the admin gave you. Type a class name and tap <b>Create class</b>. Each class gets its own six-character code.', BODY),
      shot('t-classes', 150 * mm, 'Your classes. Open one to see its code, pupils and progress.'), PageBreak()]
S += [P('2.2 Add the pupils', H2),
      P('Open the class, scroll to <b>Add pupils</b>, and paste the names from your register, one on each line. Numbering such as "1." is removed for you. Tap <b>Preview</b> first: names already in the class are marked "already here" and are skipped. Then tap <b>Add</b>. A class can hold up to 80 pupils.', BODY),
      P('Children tap their name, so use what they can read. If two children share a name, add a letter: "Mei T." and "Mei L.".', BODY),
      shot('t-add', 150 * mm, 'Paste, Preview, then Add.'), Spacer(1, 8),
      P('2.3 Give out the class code card', H2),
      P('Tap <b>Class code card</b>, then <b>Print</b>. Pin it up or stick it in each device case. The card has a <b>QR code</b>: a tablet that scans it opens the game with the class already chosen, so only the name tap is left. A grown-up types the code once on each shared device. After that, each child only taps their own name.', BODY),
      shot('t-card', 118 * mm, 'The printable class code card with its QR code. The address shown on your own card is your real site.'), PageBreak()]
S += [P('2.4 Reading the progress table', H2),
      P('At the top, <b>this week</b>: rounds played, how many pupils played, and how many phrases are due for review. Each row is a pupil. <b>Pupils who may need a look come first</b>, with a plain reason (not started, not played for 7 days or more, missing the same phrases). It is a prompt, not a score. Then: last played, rounds this week, <b>Met</b> (cards won), <b>Secure</b> (right first time on two days in two different activities), <b>Due</b> (ready to be asked again), <b>In writing</b> (phrases you recorded as spotted), and the three phrases the pupil missed most. The star columns come last, grouped by zone; each shows the best round at that level. <b>Download CSV</b> exports the table.', BODY),
      shot('t-progress', 166 * mm, 'Progress table (first pupil and the first columns shown). The table scrolls sideways.'), Spacer(1, 6),
      ]
S += callout('How stars are earned', [
    'A round has five questions (Match counts as one). Stars are for questions answered right <b>first time</b>: all five = 3 stars, three or four = 2 stars, fewer = 1 star. Finishing a round always opens the next level.',
    'A phrase a pupil misses and has to be shown comes back once at the end of the round.'], MINT)
S += [PageBreak(), P('2.5 Reading the class heat map', H2),
      P('Every item in the game is a box, grouped by level. The box shows <b>misses / answers</b> for the whole class, for example 14/18. The darker the box, the larger the share of first-try misses. Pale boxes were mostly right. <b>A grey box has fewer than five answers: too few to read much into.</b> Use the zone buttons to look at one zone. Under a dark box you may see <b>often mixed up with</b>: the phrase pupils most often tapped instead. Tap a box to open <b>Teach this</b>.', BODY),
      shot('t-heat', 150 * mm, 'Heat map (first Feelings levels shown). Counts are always printed, never colour alone.'), Spacer(1, 6)]
S += callout('Read the numbers, not just the colour', [
    'A box with few answers (for example 1/2) can look dark from one or two misses. Look at the second number before you act on a dark box.',
    'A miss shows a pupil did not pick the right phrase on the first try. It does not tell you why. A phrase may be hard, unfamiliar, or worded in a way your pupils find confusing. If a phrase looks odd to you, tell the project owner so the wording can be fixed.'])
S += [P('Teach this, and Spotted in writing', H2),
      P('<b>Teach this</b> shows one phrase large enough for the board: what it means, a plain sentence and a better one, the phrases this class mixes it up with, and three lines to finish in the pupils\' own books. Print it if you like. Children write in their books, in pencil; the game never asks them to type.', BODY),
      shot('t-teach', 140 * mm, 'Teach this: one phrase for the board.'), Spacer(1, 6),
      P('When a pupil uses a phrase in their own writing, record it under <b>Spotted in writing</b>: pick the pupil, pick the phrase from the list, Record. The pupil\'s Phrase Book shows a gold edge on that card, and three recorded phrases earn the pen for their book friend. Undo removes a mistake. Pupils never see who recorded it or when.', BODY),
      shot('t-spots', 150 * mm, 'Spotted in writing.'), Spacer(1, 6)]
S += [P('2.6 Ideas for using it (suggestions, not evidence)', H2)]
S += B(['Teach the two or three darkest phrases directly before the next session: say them, act them out, use them in a sentence about your own school day.',
        'Ask pupils to write one sentence with a phrase they won a card for, and read it to a partner. Then ask: "Is this the right moment for that phrase?" That is what the game\'s Less is more activity is about.',
        'Choose the phrases to teach from the heat map, but trust a dark box only when it has five or more answers.',
        'Use the heat map to choose which level to run for the whole class next, instead of letting everyone start at level 1.',
        'Pair a pupil with many dashes with one who has finished more levels, and let them share a device for a round.'])
S += [PageBreak(), P('2.7 Zones, Junior mode and the Trailblazer badge', H2),
      P('Every class has four zones, <b>Feelings</b>, <b>Idioms</b>, <b>Words</b> and <b>Show It</b>. A fifth, <b>Show Me</b>, is for Junior classes only. Pupils choose a zone with the buttons at the top of the home screen, and each zone has its own numbered stones.', BODY),
      P('For P2 and P3, open the class and tap <b>Junior mode: off</b> to switch it on. Pupils in a Junior class start with <b>the Words and Show Me zones</b>. Every question is read aloud, tapping a word reads it aloud, and buttons and text are bigger. Switch it off again and pupils see Feelings, Idioms, Words and Show It; nothing is lost.', BODY),
      shot('t-junior-top', 150 * mm, 'A Junior class: the Junior mode button is on the class page.'), Spacer(1, 6)]
S += callout('The Trailblazer badge', [
    'A Junior pupil who finishes <b>all six Words levels</b> earns the <b>Trailblazer</b> badge, a gold rosette. A card celebrates it on that round\'s end screen, and the badge stays on their home screen.',
    'It unlocks <b>Feelings, Idioms and Show It for that pupil only</b>. Classmates who have not finished Words still see Words and Show Me only.',
    '"All six" means each level finished once with at least 1 star, as with every level in the game. It does not mean the pupil knows every word. The rule is one setting in the code (AHEAD_STARS) if you want 2 stars on every level.'], MINT)
S += [shot('t-junior-progress', 166 * mm, 'A Junior class table: Words columns, a Feelings column once played, and a Trailblazer star beside Alya.'), Spacer(1, 6),
      P('2.8 Looking after the class', H2),
      table([['Button', 'What it does'],
             ['New code', 'Makes a new code. The old code stops working and everyone is signed out. Use when the code has spread beyond the class.'],
             ['Rename', 'Changes the class name pupils see after typing the code.'],
             ['Archive / Restore', 'Archive switches the class off: its code stops working, nothing is deleted. Restore turns it back on.'],
             ['Delete class', 'Removes the class, its pupils and all their results for good. Only for classes you own. There is no undo.'],
             ['Remove (next to a pupil)', 'Removes that pupil and their results.']], [42 * mm, CW - 42 * mm]),
      Spacer(1, 8),
      P('2.9 Shared devices', H2)]
S += B(['A pupil\'s name chip appears at the top of the home screen. If the wrong name was tapped, tap the chip and choose again.',
        'Pupil progress lives on the server for class pupils, so they can use any device after typing the code.',
        'Anyone can play as a guest with "Just try it". Guest progress stays on that one device and does not appear on your teacher page.'])
S += [NextPageTemplate('pupil'), PageBreak()]

# ---------------- part 3 pupil ----------------
S += [P('Part 3: Pupils', BIGH),
      P('Wow Words helps you find the best phrase for a feeling. You only tap. You never type.', BIG),
      KeepTogether([P('1. Get in', st('p1', fontName='Helvetica-Bold', fontSize=16, leading=20, spaceAfter=6)),
      phones([('p-welcome', 'Tap My class'), ('p-code', 'A grown-up types the code once'), ('p-names', 'Tap your name')], 34 * mm)]), Spacer(1, 6),
      P('No code? Tap <b>Start</b> then <b>Just try it</b> to play on your own. Your stars stay on this device only.', BIG),
      KeepTogether([P('2. Pick a stone', st('p2', fontName='Helvetica-Bold', fontSize=16, leading=20, spaceAfter=6)),
      phones([('p-home-new', 'Level 1 is open'), ('p-learn', 'Read, then tap Play'), ('p-swap-1', 'Your first question')], 34 * mm)]),
      PageBreak()]

acts = [
 ('Swap it', 'p-swap-2', 'Tap the plain words.  Pick a better phrase.  Tap Check.', 'The plain words in the sentence are underlined. Tap them, pick the phrase that fits best, then tap <b>Check</b>.'),
 ('Match', 'p-act-match', 'Tap a phrase.  Tap its meaning.', 'A right pair stays. A wrong pair jumps back. Match all four.'),
 ('Fits the scene', 'p-act-scene', 'Pick the phrase that fits.', 'Read the sentence and the empty box. Which phrase belongs there?'),
 ('Build it', 'p-act-build', 'Tap the chunks in order.', 'Tap the pieces to make the sentence. Tap a piece in your sentence to take it back.'),
 ('Story order', 'p-act-story', 'Tap the sentences in order.', 'Which happened first? Which happened next? Which happened last?'),
 ('Less is more', 'p-act-less', 'Tap the extras. Keep one phrase.', 'Every sentence has a phrase. Only one is for the real event. Tap the others to take them out. A good writer uses one great phrase, not three.')]
S += [P('3. The six activities', st('p3', fontName='Helvetica-Bold', fontSize=16, leading=20, spaceAfter=6))]
rows = []
for k in range(0, 6, 3):
    cells = []
    for name, im, ins, how in acts[k:k + 3]:
        cells.append([shot(im, 38 * mm), Spacer(1, 3), P('<b>%s</b>' % name, st('an', fontSize=12, leading=15, spaceAfter=2)), P('<i>%s</i>' % ins, st('ai', fontSize=9, leading=12, spaceAfter=2)), P(how, st('ah', fontSize=9, leading=12.5, spaceAfter=0))])
    rows.append(cells)
t = Table(rows, colWidths=[CW / 3] * 3); t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 3), ('RIGHTPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 10)]))
S += [t, PageBreak()]

S += [KeepTogether([P('4. Stuck? You can get help', st('p4', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-help', 'Tap the ? button for a how-to'), ('p-hint', 'Wrong once? You get a hint'), ('p-right', 'Right! The meaning shows')], 46 * mm)]), Spacer(1, 6)]
S += B(['The <b>?</b> button at the top shows how to play that activity. Tap <b>Got it</b> to go back to your question.',
        'If you wait a little, the thing to tap <b>glows</b>.',
        'If you get one wrong, you try again with a <b>hint</b>. After a second miss, the game shows you the answer so you learn it.',
        'The <b>speaker</b> next to the words reads them to you (if your device has a voice).'], st('pb', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [PageBreak(), KeepTogether([P('5. Stars, cards and the Phrase Book', st('p5', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-end', 'Stars, cards, take it to your book'), ('p-book', 'The Phrase Book'), ('p-book-secure', 'Secure phrases only')], 46 * mm)]), Spacer(1, 6)]
S += B(['Get a question right <b>first time</b> to win its phrase card. Hinted answers do not win a card, so try for it first.',
        'Tap <b>Phrase Book</b> to read your cards. Tap a card, then the speaker, to hear it.',
        'Some phrases are <b>chatty</b>: good in speech, not in a story or composition.',
        'Tap <b>Practise</b> on the home screen for a round of phrases. Ones that are ready to come back, and ones you have not met, come up most. It has no stars, so there is no pressure.',
        'A phrase is <b>Secure</b> when you got it right first time on two different days, in two different kinds of question. Use the <b>Phrase Book</b> buttons (All, Secure, Review, Not met) to look. A <b>gold edge</b> means your teacher saw you use that phrase in your own writing.',
        'At the end of a round, <b>Take it to your book</b> gives you one phrase to try in your own writing book.'], st('pb2', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [Spacer(1, 6), KeepTogether([P('6. Sound and calm', st('p6', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-home', 'Speaker: sound on or off. Wave: calm mode'), ('p-about', 'About: version, hold to start again')], 46 * mm)]), Spacer(1, 6)]
S += B(['The <b>speaker</b> button switches game sounds on or off.',
        'The <b>wave</b> button (home screen) switches animations off. The mascot hides too. Choose it if movement bothers you.'], st('pb3', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [PageBreak(), KeepTogether([P('7. Zones', st('p7z', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-home', 'Feelings'), ('p-zone-idioms', 'Idioms')], 46 * mm)]), Spacer(1, 6)]
S += B(['Tap <b>Feelings</b>, <b>Idioms</b>, <b>Words</b> or <b>Show It</b> at the top to change zone. Each zone has its own stones.',
        'Your stars and cards stay safe in every zone.'], st('pb4', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [Spacer(1, 8), KeepTogether([P('8. Young learners (P2 and P3) and the Trailblazer badge', st('p8z', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-junior-home', 'Words and Show Me to start'), ('p-junior-q', 'Read aloud, big buttons'), ('p-trail-home', 'Badge on Home')], 38 * mm)]), Spacer(1, 6)]
S += B(['In a Junior class you start with the <b>Words</b> and <b>Show Me</b> zones. The game reads each question to you, and tapping a word reads it again.',
        'Finish all six Words levels to win the <b>Trailblazer</b> badge. Then Feelings, Idioms and Show It open for you.'], st('pb5', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [PageBreak(), KeepTogether([P('9. Show it, do not just tell it', st('p9z', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-show-home', 'Show It zone'), ('p-show-swap', 'Swap the telling words'), ('p-show-rung', 'Tell, idiom or show?')], 46 * mm)]), Spacer(1, 6)]
S += B(['<b>Telling</b> names the feeling: \"Mei was scared.\" <b>Showing</b> lets the reader see it: \"Mei clutched the light switch with a shaking hand.\"',
        'In <b>Show It</b> (P4 to P6) you swap the telling words for a detail, match details to feelings, and sort sentences into <b>Tell</b>, <b>Idiom</b> and <b>Show</b>. An idiom is a ready-made phrase, such as \"had her heart in her mouth\". It is a tool, but a detail you can see is often stronger.',
        'The six levels teach body language, face and voice, action, the five senses, setting and weather, and small details that show what a person is like.',
        '<b>Show Me</b> (P2 and P3) uses short sentences and only Tell and Show.'], st('pb9', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [Spacer(1, 6), phones([('p-show-senses', 'Which sense is it?'), ('p-show-card', 'The card shows all three'), ('p-showme-home', 'Show Me (Junior)')], 46 * mm), Spacer(1, 6)]
S += [PageBreak(), KeepTogether([P('10. Home, Play next and your book friend', st('p10z', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-home-v8', 'Play next, zones and stones'), ('p-howto', 'First time: how to play'), ('p-pet', 'My book friend')], 46 * mm)]), Spacer(1, 6)]
S += B(['<b>Play next</b> picks for you. If five or more phrases are ready to come back, it says <b>Review</b>; tap it for a round of those. Otherwise it takes you to the next level. When it says Review, <b>Continue level</b> sits underneath. A new level starts with <b>Meet the phrases</b>: read them, then tap Play. A stone with a <b>circling arrow</b> has phrases to review; a stone with a <b>gold star</b> has every phrase Secure.',
        'The first time each kind of question appears, a <b>How to play</b> card opens by itself. Tap <b>Got it</b>. It will not open again by itself; the <b>?</b> button shows it any time. In a Junior class it is read aloud.',
        'Tap the small book at the top left of Home to meet <b>your book friend</b>. It grows as you win cards: Notebook, Sketchbook, Storybook, Big Book, Golden Book, Great Book. Pick a colour. Each zone gives an accessory once you have won about a third of its cards, and it turns gold when you have them all. Tap an accessory to wear it, tap again to take it off.',
        'Your book friend and its colour are saved with your name, so it follows you to any device. Cards come only from first-time-right answers, so speed never counts. Calm mode shows it still. Teachers do not see it on their table.'], st('pb10', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [PageBreak(), KeepTogether([P('11. Two new kinds of question, and meeting phrases', st('p11z', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-meet', 'Meet the phrases (new level)'), ('p-ladder', 'Mild to strong'), ('p-strength', 'Better or too much?')], 46 * mm)]), Spacer(1, 6)]
S += B(['<b>Meet the phrases</b> shows the first phrases of a new level with their meanings. Read them, then tap <b>Play</b>.',
        '<b>Mild to strong:</b> tap three phrases in order, the mildest first.',
        '<b>Better or too much?</b> Pick the phrase that is the right size for the moment. A big phrase for a small moment is too much.',
        'If you tap a wrong phrase, the game tells you what it means. That is how you learn the difference.',
        'If you have played before, after you tap your name the game shows <b>your book friend</b> and asks <b>Is this you?</b>. Tap Yes. Tap Not me to pick again.'], st('pb11', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [Spacer(1, 6), PageBreak(), P('A good writer\'s rule', st('p7', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      P('One good phrase is plenty. Pick it with care, only where it fits. Chatty phrases belong in speech.', BIG),
      PageBreak()]

# ---------------- pupil card ----------------
S += [P('Pupil quick card', BIGH), P('Cut this out or print it big.', st('pq', fontSize=11, spaceAfter=10))]
steps = ['Open the game. Tap <b>Start</b>.', 'First time on this device? A grown-up types the <b>class code</b>.', 'Tap <b>your name</b>.', 'Tap <b>Play next</b> or a <b>stone</b>.', 'Tap, tap, tap. Tap <b>Check</b>.', 'Stuck? Tap the <b>?</b>. Wait for the <b>glow</b>.', 'Win <b>stars</b> and <b>phrase cards</b>! Make them <b>Secure</b>.']
rows = [[P('<b>%d</b>' % (i + 1), st('qn', fontName='Helvetica-Bold', fontSize=26, leading=30, alignment=TA_CENTER, spaceAfter=0, textColor=INK)), P(s, st('qt', fontSize=17, leading=22, spaceAfter=0))] for i, s in enumerate(steps)]
t = Table(rows, colWidths=[22 * mm, CW - 22 * mm], rowHeights=[20 * mm] * len(steps))
t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'MIDDLE'), ('BOX', (0, 0), (-1, -1), 1.5, INK), ('INNERGRID', (0, 0), (-1, -1), 0.6, INK), ('BACKGROUND', (0, 0), (0, -1), SUN), ('BACKGROUND', (1, 0), (1, -1), colors.white)]))
S += [t, Spacer(1, 10), P('Class code: ______________________', st('qc', fontName='Helvetica-Bold', fontSize=18, leading=24, spaceBefore=10))]
S += [NextPageTemplate('main'), PageBreak()]

# ---------------- appendix ----------------
S += [P('Quick reference', H1),
      table([['Zone', 'Levels', 'Items', 'For'],
             ['Feelings', '8', '80 feeling phrases', 'P4 to P6'], ['Idioms', '8', '80 idioms', 'P4 to P6'], ['Words', '6', '60 single words', 'P2 and P3 (any class can play)'], ['Show It', '6', '60 show-not-tell details', 'P4 to P6'], ['Show Me', '3', '30 short details', 'P2 and P3 (Junior classes)']], [30 * mm, 22 * mm, 55 * mm, CW - 107 * mm]),
      Spacer(1, 8),
      table([['Feelings level', 'Feeling', 'Example phrase'],
             ['1', 'Happy', 'over the moon'], ['2', 'Sad', 'reduced to tears'], ['3', 'Angry', 'blinded by rage'], ['4', 'Scared', 'shake like a leaf'],
             ['5', 'Surprised', 'taken aback'], ['6', 'Excited', 'bounce off the walls'], ['7', 'Hurt', 'writhed in pain'], ['8', 'Tired', 'slept like a log']], [22 * mm, 40 * mm, CW - 62 * mm]),
      Spacer(1, 10),
      table([['Question', 'Answer'],
             ['How many items?', '310: 80 Feelings phrases (8 levels), 80 Idioms (8 levels), 60 Words (6 levels), 60 Show It details (6 levels) and 30 Show Me details (3 levels), 10 in each level, plus 1 story per level. In Feelings and Idioms each phrase also has two extra contexts.'],
             ['What is Junior mode?', 'A per-class switch (teacher page). Pupils start with Words and Show Me, with questions read aloud and bigger buttons.'],
             ['What is the Trailblazer badge?', 'Earned by a Junior pupil who finishes all six Words levels. It opens Feelings, Idioms and Show It for that pupil only.'],
             ['How long is a round?', 'Five questions. A missed phrase that had to be shown comes back once.'],
             ['How are stars earned?', 'Questions right first time: 5 = 3 stars, 3 or 4 = 2 stars, fewer = 1 star.'],
             ['What is Play next?', 'A Home button. It says Review when five or more phrases are due; otherwise it goes to the next level in the current zone; when the zone is all 3 stars it points to Practise.'],
             ['What is Secure?', 'A phrase answered right first time on two different days in two different activities. Never taken away. Met (a card) is easier than Secure.'],
             ['When does a phrase come back?', 'After 1, 3, 7 and 21 days as it keeps being right; a miss moves it back a box. Phrases from before 1.0 are spread over the first few days.'],
             ['How long is data kept?', 'Until the class is archived, then 90 days (RETENTION_DAYS; 0 = never delete automatically).'],
           ['What is the book friend?', 'A character that grows with the cards a pupil has won. The pupil picks a colour and an accessory. Saved with the pupil, not shown to teachers.'],
           ['What wins a card?', 'A phrase answered right first time. Hinted answers do not count.'],
             ['What opens the next level?', 'Finishing a round at the one before.'],
             ['What does Practise do?', 'Eight phrases from unlocked levels, leaning towards ones missed before. No stars.'],
             ['Where do teacher results come from?', 'Rounds played by pupils who signed in with the class code. Guest play is not recorded.'],
             ['Does it work offline?', 'The game loads offline after the first visit. Class results are sent when the device is online again.']], [52 * mm, CW - 52 * mm]),
      PageBreak(),
      P('Notes for the project owner', H2)]
S += B(['The wording of every phrase item, and the 32 "Less is more" paragraphs, must be read by a teacher in <font face="Courier">content/REVIEW.md</font>. The checker enforces shape, not whether a sentence is good English for your pupils.',
        'The "Build it" check is a heuristic: it confirms a role grammar leaves exactly one sensible word order. It is not a grammar parser.',
        'The Idioms and Words items are my own wording, not from a source guide. Their headwords have not been checked against your school\'s guides.',
        'The Show It and Show Me details, their idioms and the sense tags are my own wording, with no source list. The game only offers wrong tiles from other feeling families, but body details overlap in life (a gasp can be surprise or fear). Read them in content/REVIEW.md.',
        '<b>New in 1.0, AI-drafted and unread by a teacher:</b> the 320 extra contexts, 18 ladders and 32 Better or too much? questions. Their drafters\' doubts are at the end of REVIEW.md (for example: Pain-level scenes are weaker, and a few fear phrases can fit one scene equally).',
        'Not yet verified: real tablets, real children, the browser\'s British voice on school devices, the weekly clean-up run on Cloudflare\'s own scheduler, and your school\'s data rules. The review intervals (1, 3, 7, 21 days) are a sensible default, not tuned on pupils.',
        '<b>Left out on purpose in 1.0:</b> a page for one pupil, setting a class focus, an in-app way to flag wording for review, recovering a deleted class, forcing a new teacher to change their first password, and making many teacher accounts at once.'])
S += [PageBreak(), P('Data note for your school', H1),
      P('<i>A description of what the software does, for the teacher, the data protection contact and the principal. It is not legal advice; your school decides whether it meets its policy and the PDPA.</i>', BODY),
      P('What a pupil record holds', H2)]
S += B(['The first name a teacher typed. No surname, photo, email or date of birth.', 'Progress: levels and stars, cards won, and a small memory for each phrase (box, last day asked, days right, activities, Secure).', 'Answers: for each question in a signed-in round, the phrase, the activity, right first time or not and, if wrong, which phrase was tapped.', 'Phrases a teacher recorded as seen in writing, with the teacher\'s name and the date.'])
S += [P('What it does not hold', H2), P('No free text typed by children (there is no typing), no audio, camera or location, no advertising or analytics, and no requests to other companies from the pupil game. Guest play sends nothing.', BODY),
      P('Who sees it, and where', H2), P('The teachers of that class and the admin. It is stored in the school\'s own Cloudflare account (one Worker and one D1 database).', BODY),
      P('How long it is kept', H2), P('A live class is kept until archived or deleted. <b>An archived class is deleted automatically 90 days after it was archived</b>, with every pupil, answer and writing record in it, by a weekly run. 90 days is the default chosen for 1.0; change <font face="Courier">RETENTION_DAYS</font> (0 turns it off). The admin page shows each archived class and its deletion date. Restoring a class before that date cancels the deletion.', BODY),
      P('Access and correction', H2), P('Export downloads everything held about one pupil as a file. Remove erases it, with no undo. The class table downloads as a CSV file.', BODY),
      P('For the school to decide', H2)]
S += B(['Whether 90 days suits your policy.', 'Who is admin and who may have teacher accounts.', 'Whether parents are told (suggested wording: the game stores a first name and game progress for the class teacher, in the school\'s account, and deletes it 90 days after the class is archived).', 'Backups: the software makes none; Cloudflare D1 offers a short restore window.'])
S += [P('Not checked: this has not been reviewed by a security professional or tested on a real school network. Treat the admin password like any account that holds pupil names.', SMALL)]
doc.build(S)
print('built')
