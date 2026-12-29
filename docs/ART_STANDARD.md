# Newsroom art standard

This is the image standard for PsychoPharmRef Newsroom pieces: the home-page front page, `/news/`, and each `/news/<slug>/` article. It matches the live layout and the photo script. Future weekly batches should follow it. The operational checklist lives in `.claude/skills/newsroom-week/SKILL.md`.

Jerad Shoemaker’s preference: **use an old photograph whenever a suitable one exists.** Prefer historical and vintage photographs — archival pictures of early psychiatry, pharmacology laboratories, apothecaries, scientists, hospitals, lab equipment, and botanicals — that are public domain or openly licensed. Keep the original SVG illustration as the fallback when no suitable old photograph exists.

## How a cover is chosen

Every piece gets both of these:

1. **SVG cover (required).** `hugo-site/static/news/covers/<slug>.svg`. This is the fallback. The article template uses the photo when `photo` is set, and the SVG again if the photo lines are removed.
2. **Photograph (when one fits).** A cropped JPEG at `hugo-site/static/news/photos/<slug>.jpg`, plus an 800 px copy `<slug>-800.jpg` for phones and thumbnails.

The article page (`hugo-site/layouts/news/single.html`) shows `photo` if present, otherwise `cover`. The front-page feed (`layouts/news/list.json`) does the same. Cards crop the 16:9 image to 4:3 in the headline rail and, on narrow cards, in the grid. Keep the subject near the centre.

Use a photograph when it shows the subject, the place, the apparatus, or the historical moment the piece is about. Keep the illustration when:

- the piece is a mechanism explainer and no free historical image actually shows the science;
- the only available pictures are modern, poorly resolved, unlicensed, or ethically unsuitable;
- a portrait of the person exists only below about 800 px on the short side after cropping.

A modern building photo is acceptable for a current FDA or policy story when no older image of that institution exists. An old photograph is still preferred when one honestly fits.

## Source priority

Search in this order. Stop at the first image that is old enough, sharp enough, and clearly licensed.

1. **Wikimedia Commons**, including files that Commons hosts from the archives below. The fetch script reads licence, author, and file page from the Commons API.
2. **Library of Congress** (Prints and Photographs, including HABS/HAER). U.S. government works and many pre-1929 publications are public domain. Prefer a Commons copy so the script can verify the licence.
3. **NIH / U.S. National Library of Medicine Digital Collections.**
4. **Wellcome Collection**, CC BY files, usually already on Commons with a `Wellcome` identifier in the filename.
5. **Smithsonian Open Access** (CC0).
6. **U.S. National Archives** (NARA). Federal photographs are generally public domain; confirm the item page.
7. **Australian War Memorial**, public-domain items only, via the existing `awm:<id>` source in the fetch script.

Do not hotlink. Download, crop, and commit the files.

Other open archives may be used only when the item page states a licence this standard accepts, and the credit can be written in the same front-matter fields. If the fetch script cannot verify that source, do not add the photo by hand. Keep the SVG.

## Licence rules

Accept only:

- Public domain
- CC0
- CC BY (any version)
- CC BY-SA (any version)

Refuse:

- All rights reserved, “used with permission,” editorial-use-only, or no licence stated
- CC BY-NC, CC BY-ND, and CC BY-NC-SA
- Fair use
- A Commons file whose only tag is “no known copyright restrictions” without a public-domain or Creative Commons statement the script will accept
- Images scraped from news sites, journals, publisher PDFs, drug labels, or company press kits

How to verify:

1. Open the file page, not a search thumbnail.
2. Read the licence template and the source line. For a U.S. federal photograph, the author should be a government office or employee acting officially.
3. For Wellcome, confirm CC BY 4.0 on the Commons file page.
4. Run the fetch script. It refuses anything outside the four accepted licences and writes `photoCredit`, `photoCreditUrl`, and `photoLicense` into the article front matter.
5. If the script refuses the file, keep the illustration. Do not override the refusal.

Public-domain portraits of historical figures are fine. A living person’s photograph still needs a free licence; being famous is not a licence.

## What to avoid

- AI-generated images presented as historical photographs, and any “vintage” fake.
- Identifiable patients, or photographs whose caption or setting identifies the people as patients.
- Stigmatizing asylum imagery: restraints, locked wards used as spectacle, posed “types” of insanity, or pictures whose point is the institution’s power over confined people. A hospital building, laboratory, or empty ward photographed as architecture can be used. A workshop photograph of named or unnamed inmates should not.
- Copyrighted images, including book scans still in copyright, magazine pages, and film stills.
- Drug-brand marketing images, product shots from companies, and logos used as decoration.
- Pictures of identifiable people who are not the subject of the piece, unless they are incidental in a public historical scene and the caption does not invent their identity.
- Images under about 800 px wide after the 16:9 crop. They look soft on the lead card.
- Hotlinked images.

## Adding a photograph

1. Write the article first, including the SVG cover.
2. Add one tab-separated row to `scripts/news-photos.tsv`:

   `slug`, `commons:File:<exact name>` or `awm:<id>`, focus, alt text

   Focus runs from 0 (keep the top of a tall image) to 1 (keep the bottom). Use it to keep faces, a building’s roofline, or the working surface of a laboratory bench.
3. Run `python3 scripts/fetch-news-photo.py --manifest`.
4. Check the saved JPEG, the credit line on the built article, and the alt text.

The script:

- downloads the file;
- crops to 16:9;
- saves `hugo-site/static/news/photos/<slug>.jpg` at 1200×675, JPEG quality 82, progressive;
- saves `<slug>-800.jpg` at 800×450, quality 78;
- writes the photo fields into the article after `coverAlt`.

Do not edit those JPEGs by hand after the script runs, except to replace the source and re-run it.

## Credit shown on the page

The article figure caption is built by the template:

`photoCredit` as a link to `photoCreditUrl`, then ` · `, then `photoLicense`.

Example of what a reader sees:

> White House Press Office / Wikimedia Commons · Public domain

The script writes:

- Commons: `<Artist> / Wikimedia Commons`
- Australian War Memorial: `Australian War Memorial <id>`

Leave those fields as the script writes them. If the artist string is “Unknown author,” that is acceptable. Do not invent a photographer’s name.

SVG covers keep the caption `Illustration: PsychoPharmRef`.

## Alt text

`photoAlt` describes what is actually in the cropped photograph, in one sentence. Name the place, the date if known, and the people if they are public figures in the picture. Do not repeat the headline. Do not use period slurs or diagnostic labels that the photograph itself does not show.

`coverAlt` still describes the SVG, because the illustration remains the fallback.

Front-page images use the same alt text. Decorative empty alt is not used: the picture is part of the story link.

## Size, crop, and the layout

| Use | File | Size |
| --- | --- | --- |
| Article hero and desktop lead | `<slug>.jpg` | 1200×675 |
| Phones and thumbnails | `<slug>-800.jpg` | 800×450 |
| SVG fallback | `<slug>.svg` | viewBox 0 0 1200 675 |

The CSS displays these at `aspect-ratio: 16 / 9` with `object-fit: cover`. The headline rail and some cards crop further to 4:3. Do not put important detail only at the left or right edge.

SVG rules are unchanged: original flat illustration, under about 15 KB, no headline text, no realistic faces, desk accent colours listed in the newsroom skill.

## Visual treatment

Photographs receive a light warm grade in `css/newsroom.css`: a little sepia, slightly lower saturation, slightly higher contrast. The grade is CSS only, so the committed JPEGs stay faithful to the archive file. SVG illustrations are not graded. The point is a quieter, more consistent feed, not a costume-drama look. Do not bake a heavy sepia or fake film grain into the files.

## Commit together

Commit the article, the SVG, the two JPEGs when a photo was added, and the updated `scripts/news-photos.tsv` row in the same change as the weekly slate.
