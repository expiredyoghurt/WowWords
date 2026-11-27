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
VERSION = '0.8.0'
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
    'The Feelings phrases come from three vocabulary guides supplied by the project owner. The Idioms and Words items were written for this game and are not checked against any source list. A teacher should read every item in <font face="Courier">content/REVIEW.md</font> before pupils use it.'], CORAL)
S += [P('The eight activities', H2),
      table([['Activity', 'What a pupil does'],
             ['Swap it', 'Taps the plain words in a sentence, then picks a better phrase to replace them.'],
             ['Match', 'Taps a phrase, then taps its meaning. Four pairs.'],
             ['Fits the scene', 'Picks the phrase that fits a gap in a sentence.'],
             ['Build it', 'Taps chunks into order to make a sentence.'],
             ['Story order', 'Taps three sentences into the order they happened.'],
             ['Less is more', 'Three sentences each wear a phrase. Takes out the extras, keeps the one that fits the real event.'],
             ['Tell, idiom or show?', 'Show zones only. The same moment is written two or three ways. Taps Tell, Idiom or Show for each sentence.'],
             ['Which sense?', 'Show zones only. Taps the sense (sight, sound, smell, touch, taste) that a detail uses. Senses levels only.']], [38 * mm, CW - 38 * mm]),
      Spacer(1, 8),
      P('A level\'s first round uses the first five. After that, the last question rotates between Fits the scene, Build it and Less is more (in the Words zone, Less is more is replaced by another Swap it). In the two Show zones the last question rotates between Fits the scene, Build it, Tell, idiom or show? and, on the senses levels, Which sense? (Fits the scene again on the other levels); there is no Less is more. Children never type, so there is no spelling to get wrong.', BODY),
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
             ['Install a new version', 'Unzip it, run <font face="Courier">npx wrangler deploy</font>. If its CHANGELOG says there is a database change, run <font face="Courier">npx wrangler d1 migrations apply wow-words --remote</font> first. Versions 0.5.0 and later include one database change, <font face="Courier">0002_junior.sql</font>, so run the migrations command when you move up from an older version. 0.8.0 itself adds none.'],
             ['Change your own password', 'Password, in the top bar.']], [52 * mm, CW - 52 * mm]),
      Spacer(1, 8)]
S += [P('1.4 What is stored, and what to tell your school', H2)]
S += B(['A class name, a class code, and each pupil\'s name <b>exactly as the teacher typed it</b>. Use first names or "Mei T.", not full names.',
        'For each pupil: which levels are done, stars, phrase cards won, and for every question answered, which phrase it was, whether it was right first time, and when.',
        'No email addresses, no passwords for pupils, no advertising or tracking scripts. Guest play ("Just try it") stores progress only on that device and sends nothing.',
        'Teachers see only their own classes. The admin sees all of them.'])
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
      P('Tap <b>Class code card</b>, then <b>Print</b>. Pin it up or stick it in each device case. A grown-up types the code once on each shared device. After that, each child only taps their own name.', BODY),
      shot('t-card', 118 * mm, 'The printable class code card. The address shown on your own card is your real site.'), PageBreak()]
S += [P('2.4 Reading the progress table', H2),
      P('Each row is a pupil. The columns are grouped by zone (Feelings, Idioms, Words, Show It, Show Me) and numbered inside each zone. Each column shows the <b>best</b> round at that level (1 to 3 stars). A class table shows the Feelings, Idioms and Show It levels, and adds the Words and Show Me levels once any pupil has played them. A dash means the level has not been played. "Last played" is the most recent round. The last column lists the three phrases that pupil missed most often on the first try, with how many times.', BODY),
      shot('t-progress', 166 * mm, 'Progress table (first three of twelve pupils, and the first columns, shown). The table scrolls sideways.'), Spacer(1, 6),
      ]
S += callout('How stars are earned', [
    'A round has five questions (Match counts as one). Stars are for questions answered right <b>first time</b>: all five = 3 stars, three or four = 2 stars, fewer = 1 star. Finishing a round always opens the next level.',
    'A phrase a pupil misses and has to be shown comes back once at the end of the round.'], MINT)
S += [PageBreak(), P('2.5 Reading the class heat map', H2),
      P('Every item in the game is a box, grouped by level. The box shows <b>misses / answers</b> for the whole class, for example 14/18. The darker the box, the larger the share of first-try misses. Pale boxes were mostly right.', BODY),
      shot('t-heat', 150 * mm, 'Heat map (first four Feelings levels shown). "Wretched with grief" and "expressed outrage" stand out.'), Spacer(1, 6)]
S += callout('Read the numbers, not just the colour', [
    'A box with few answers (for example 1/2) can look dark from one or two misses. Look at the second number before you act on a dark box.',
    'A miss shows a pupil did not pick the right phrase on the first try. It does not tell you why. A phrase may be hard, unfamiliar, or worded in a way your pupils find confusing. If a phrase looks odd to you, tell the project owner so the wording can be fixed.'])
S += [P('2.6 Ideas for using it (suggestions, not evidence)', H2)]
S += B(['Teach the two or three darkest phrases directly before the next session: say them, act them out, use them in a sentence about your own school day.',
        'Ask pupils to write one sentence with a phrase they won a card for, and read it to a partner. Then ask: "Is this the right moment for that phrase?" That is what the game\'s Less is more activity is about.',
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
      phones([('p-end', 'Stars and new cards'), ('p-book', 'The Phrase Book'), ('p-card', 'A card: meaning and example')], 46 * mm)]), Spacer(1, 6)]
S += B(['Get a question right <b>first time</b> to win its phrase card. Hinted answers do not win a card, so try for it first.',
        'Tap <b>Phrase Book</b> to read your cards. Tap a card, then the speaker, to hear it.',
        'Some phrases are <b>chatty</b>: good in speech, not in a story or composition.',
        'Tap <b>Practise</b> on the home screen for a round of phrases you have missed. It has no stars, so there is no pressure.'], st('pb2', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [Spacer(1, 6), KeepTogether([P('6. Sound and calm', st('p6', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-home', 'Speaker: sound on or off. Wave: calm mode'), ('p-about', 'About: version, hold to start again')], 46 * mm)]), Spacer(1, 6)]
S += B(['The <b>speaker</b> button switches game sounds on or off.',
        'The <b>wave</b> button (home screen) switches animations off. The mascot hides too. Choose it if movement bothers you.'], st('pb3', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [PageBreak(), KeepTogether([P('7. Zones', st('p7z', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-home', 'Feelings'), ('p-zone-idioms', 'Idioms'), ('p-zone-words', 'Words')], 46 * mm)]), Spacer(1, 6)]
S += B(['Tap <b>Feelings</b>, <b>Idioms</b>, <b>Words</b> or <b>Show It</b> at the top to change zone. Each zone has its own stones.',
        'Your stars and cards stay safe in every zone.'], st('pb4', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [Spacer(1, 8), KeepTogether([P('8. Young learners (P2 and P3) and the Trailblazer badge', st('p8z', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-junior-home', 'Words and Show Me to start'), ('p-junior-q', 'Read aloud, big buttons'), ('p-trail-end', 'Trailblazer!'), ('p-trail-home', 'Badge on Home')], 38 * mm)]), Spacer(1, 6)]
S += B(['In a Junior class you start with the <b>Words</b> and <b>Show Me</b> zones. The game reads each question to you, and tapping a word reads it again.',
        'Finish all six Words levels to win the <b>Trailblazer</b> badge. Then Feelings, Idioms and Show It open for you.'], st('pb5', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [PageBreak(), KeepTogether([P('9. Show it, do not just tell it', st('p9z', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-show-home', 'Show It zone'), ('p-show-swap', 'Swap the telling words'), ('p-show-rung', 'Tell, idiom or show?')], 46 * mm)]), Spacer(1, 6)]
S += B(['<b>Telling</b> names the feeling: \"Mei was scared.\" <b>Showing</b> lets the reader see it: \"Mei clutched the light switch with a shaking hand.\"',
        'In <b>Show It</b> (P4 to P6) you swap the telling words for a detail, match details to feelings, and sort sentences into <b>Tell</b>, <b>Idiom</b> and <b>Show</b>. An idiom is a ready-made phrase, such as \"had her heart in her mouth\". It is a tool, but a detail you can see is often stronger.',
        'The six levels teach body language, face and voice, action, the five senses, setting and weather, and small details that show what a person is like.',
        '<b>Show Me</b> (P2 and P3) uses short sentences and only Tell and Show.'], st('pb9', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [Spacer(1, 6), phones([('p-show-senses', 'Which sense is it?'), ('p-show-card', 'The card shows all three'), ('p-showme-home', 'Show Me (Junior)')], 46 * mm), Spacer(1, 6)]
S += [PageBreak(), KeepTogether([P('10. Home, Continue and your book friend', st('p10z', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      phones([('p-home-v8', 'Continue, zones and stones'), ('p-howto', 'First time: how to play'), ('p-pet', 'My book friend')], 46 * mm)]), Spacer(1, 6)]
S += B(['<b>Continue</b> takes you to the next level to play. A new level opens its Learn card first. A level you have played goes straight into a round. When every level in the zone has 3 stars, Continue goes away and Practise is the main button.',
        'The first time each kind of question appears, a <b>How to play</b> card opens by itself. Tap <b>Got it</b>. It will not open again by itself; the <b>?</b> button shows it any time. In a Junior class it is read aloud.',
        'Tap the small book at the top left of Home to meet <b>your book friend</b>. It grows as you win cards: Notebook, Sketchbook, Storybook, Big Book, Golden Book, Great Book. Pick a colour. Each zone gives an accessory once you have won about a third of its cards, and it turns gold when you have them all. Tap an accessory to wear it, tap again to take it off.',
        'Your book friend and its colour are saved with your name, so it follows you to any device. Cards come only from first-time-right answers, so speed never counts. Calm mode shows it still. Teachers do not see it on their table.'], st('pb10', fontSize=13, leading=18, leftIndent=16, bulletIndent=4, spaceAfter=5))
S += [Spacer(1, 6), PageBreak(), P('A good writer\'s rule', st('p7', fontName='Helvetica-Bold', fontSize=20, leading=24, spaceAfter=8)),
      P('One good phrase is plenty. Pick it with care, only where it fits. Chatty phrases belong in speech.', BIG),
      PageBreak()]

# ---------------- pupil card ----------------
S += [P('Pupil quick card', BIGH), P('Cut this out or print it big.', st('pq', fontSize=11, spaceAfter=10))]
steps = ['Open the game. Tap <b>Start</b>.', 'First time on this device? A grown-up types the <b>class code</b>.', 'Tap <b>your name</b>.', 'Tap a <b>stone</b>. Tap <b>Play</b>.', 'Tap, tap, tap. Tap <b>Check</b>.', 'Stuck? Tap the <b>?</b>. Wait for the <b>glow</b>.', 'Win <b>stars</b> and <b>phrase cards</b>!']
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
             ['How many items?', '310: 80 Feelings phrases (8 levels), 80 Idioms (8 levels), 60 Words (6 levels), 60 Show It details (6 levels) and 30 Show Me details (3 levels), 10 in each level, plus 1 story per level.'],
             ['What is Junior mode?', 'A per-class switch (teacher page). Pupils start with Words and Show Me, with questions read aloud and bigger buttons.'],
             ['What is the Trailblazer badge?', 'Earned by a Junior pupil who finishes all six Words levels. It opens Feelings, Idioms and Show It for that pupil only.'],
             ['How long is a round?', 'Five questions. A missed phrase that had to be shown comes back once.'],
             ['How are stars earned?', 'Questions right first time: 5 = 3 stars, 3 or 4 = 2 stars, fewer = 1 star.'],
             ['What is Continue?', 'A Home button that goes to the next level to play in the current zone. It goes away when the zone is all 3 stars.'],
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
        'Not yet verified: real tablets, real children, the browser\'s British voice on school devices, and your school\'s data rules.'])
doc.build(S)
print('built')
