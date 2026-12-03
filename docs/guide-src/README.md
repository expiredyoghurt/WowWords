# Rebuilding the PDF guide

The guide is made by three scripts, kept here so the next person can regenerate it after a feature change.

1. `capture.mjs` starts the real Worker code over the SQLite stand-in for D1, seeds two classes (a regular one and a Junior one) and takes the screenshots with the machine's Playwright. Edit `P` at the top if the repo is not at `/home/claude/wow-words`. Run it from a working folder that has an empty `shots/` folder: `node capture.mjs`.
2. Convert the PNGs in `shots/` to JPEGs in `img/` (width at most 1400, quality 86). Crop `t-progress` to its first three pupil rows and `t-heat` to the first four levels, or reportlab will refuse the very tall images.
3. `python3 run2.py` builds `Wow-Words-Guide.pdf` (reportlab, pdftotext and pdfinfo needed). It builds twice to fill in the page numbers.

Update `VERSION` and the text in `build_guide.py` for each release. The guide text is hand-written, so it does not update itself.
Pupil screenshots come from test/visual/baselines (copied into img/); teacher shots come from capture.mjs. Run capture.mjs, then run2.py.
