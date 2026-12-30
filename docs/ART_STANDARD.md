# Newsroom art standard

This is the image standard for PsychoPharmRef Newsroom pieces: the home-page front page, `/news/`, and each `/news/<slug>/` article. Every image on a new or revised piece must pass the checklist below. Older published pieces are not rewritten just because the minimum rose. The operational steps live in `.claude/skills/newsroom-week/SKILL.md`.

Jerad Shoemaker’s preference: use an old photograph whenever a suitable one exists. Prefer historical and vintage photographs — archival pictures of early psychiatry, pharmacology laboratories, apothecaries, scientists, hospitals, lab equipment, and botanicals — that are public domain or openly licensed.

## Pass/fail checklist

An image fails if any line fails.

1. **Old image expected.** Use a genuine old photograph. If none is suitable, use a period engraving, plate, or scientific illustration. A modern photograph of an old building or specimen does not meet this line.
2. **SVG only as a last resort.** Keep the SVG only after a documented search of several archives and several related subjects: people, places, apparatus, plants, institutions, and earlier history of the topic. Record what was searched, and why each candidate failed, in the pull request.
3. **Resolution, with no upscaling.** After the 16:9 crop, the source frame must be at least **1200×675 pixels**. That is the hero file the page actually serves. A smaller frame would have to be enlarged, and enlargement cannot restore detail. The previous floor of about 800 px is no longer enough. `scripts/fetch-news-photo.py` refuses a crop smaller than 1200×675 and does not write the photo.
4. **Readable at thumbnail size.** The subject must be clear on the lead card and on the small rail thumbnail. The scan needs a usable tonal range and focus. Muddy, flat, or blown-out scans fail.
5. **Clean crop.** No leftover captions, printed borders, stamps, watermarks, photographer signatures, or scan edges in the 16:9 crop.
6. **Specific and honest.** A caption must be able to say, in one sentence, how the picture connects to the article. Generic filler fails: a random shop, a random building, or a stock laboratory with no stated link. The caption must not imply a connection that is not real. Do not say a person is in a photograph if they are not.
7. **No repeats.** Do not reuse an image already used on another newsroom piece. Across one week, vary the subject: not seven buildings, and not seven pharmacies.
8. **Fallback SVG bar.** If an SVG is shown, it must be a composed, detailed, topic-specific illustration. Generic folders, calendars, clipboards, and pill bottles fail.
9. **Licence, credit, dignity, and no fakes.** The rules in the sections below still apply. No AI-generated “historical” photographs. No identifiable patients. No stigmatizing asylum imagery.
10. **Visual check before the pull request.** Look at every new or replaced image at hero size and at thumbnail size. Check the crop, the caption, and the credit line on the built page.

## How a cover is chosen

Every piece gets both of these:

1. **SVG cover (required).** `hugo-site/static/news/covers/<slug>.svg`. This is the fallback. The article template uses the photo when `photo` is set, and the SVG again if the photo lines are removed.
2. **Photograph or period image (expected).** A cropped JPEG at `hugo-site/static/news/photos/<slug>.jpg`, plus an 800 px copy `<slug>-800.jpg` for phones and thumbnails. The 800 px file is a downscaled delivery copy. It is not the resolution minimum.

The article page (`hugo-site/layouts/news/single.html`) shows `photo` if present, otherwise `cover`. The front-page feed (`layouts/news/list.json`) does the same. Cards crop the 16:9 image to 4:3 in the headline rail and, on narrow cards, in the grid. Keep the subject near the centre.

## Source priority

Search in this order. Do not stop at the first usable file if a closer subject exists in the same search.

1. **Wikimedia Commons**, including files that Commons hosts from the archives below. The fetch script reads licence, author, and file page from the Commons API.
2. **Library of Congress** (Prints and Photographs, including HABS/HAER). Prefer a Commons copy so the script can verify the licence.
3. **NIH / U.S. National Library of Medicine Digital Collections.** If the NLM item page says the image may be under copyright, do not use it, even when a Commons copy carries a free-licence tag.
4. **Wellcome Collection**, CC BY files, usually already on Commons with a `Wellcome` identifier in the filename.
5. **Smithsonian Open Access** (CC0).
6. **U.S. National Archives** (NARA). Federal photographs are generally public domain; confirm the item page.
7. **Biodiversity Heritage Library** and other plate archives, only when the item page states a licence this standard accepts. CC BY-NC-SA does not qualify.
8. **Australian War Memorial**, public-domain items only, via the existing `awm:<id>` source in the fetch script.
9. **Paris Musées**, only when the item page itself shows the CC0 dedication. The fetch script reads that page through `parismusees:<node id>` and refuses the file if the CC0 mark is missing.

Do not hotlink. Download, crop, and commit the files.

Other open archives may be used only when the item page states a licence this standard accepts, and the credit can be written in the same front-matter fields. If the fetch script cannot verify that source, do not add the photo by hand. Keep the SVG, and say so in the pull request.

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
- An archive page that says the item may be under copyright
- Images scraped from news sites, journals, publisher PDFs, drug labels, or company press kits

How to verify:

1. Open the file page, not a search thumbnail.
2. Read the licence template and the source line. For a U.S. federal photograph, the author should be a government office or employee acting officially.
3. Open the source archive page when the Commons file names one. If that page withholds permission, do not use the file.
4. For Wellcome, confirm CC BY 4.0 on the Commons file page.
5. Run the fetch script. It refuses anything outside the four accepted licences, refuses a crop smaller than 1200×675, and writes `photoCredit`, `photoCreditUrl`, and `photoLicense` into the article front matter.
6. If the script refuses the file, keep looking, or keep the illustration. Do not override the refusal.

Public-domain portraits of historical figures are fine. A living person’s photograph still needs a free licence; being famous is not a licence.

## What to avoid

- AI-generated images presented as historical photographs, and any “vintage” fake.
- Identifiable patients, or photographs whose caption or setting identifies the people as patients.
- Stigmatizing asylum imagery: restraints, locked wards used as spectacle, posed “types” of insanity, or pictures whose point is the institution’s power over confined people. A hospital building, laboratory, or empty ward photographed as architecture can be used. A workshop photograph of named or unnamed inmates should not.
- Copyrighted images, including book scans still in copyright, magazine pages, and film stills.
- Drug-brand marketing images, product shots from companies, and logos used as decoration.
- Pictures of identifiable people who are not the subject of the piece, unless they are incidental in a public historical scene and the caption does not invent their identity.
- Crops smaller than 1200×675, and any upscaling.
- Hotlinked images.

## Adding a photograph

1. Write the article first, including the SVG cover.
2. Search the archives and subjects in the checklist. Keep notes for the pull request.
3. Add one tab-separated row to `scripts/news-photos.tsv`:

   `slug`, `commons:File:<exact name>`, `awm:<id>`, or `parismusees:<node id>`, focus, alt text, and optionally a crop box

   Focus runs from 0 (keep the top of a tall image) to 1 (keep the bottom). Use it to keep faces, a building’s roofline, or the working surface of a laboratory bench. A crop box is `left,top,right,bottom` in source pixels. Use it only to leave out a mount, a page margin, or a printed caption before the 16:9 crop. The script still checks the licence and still refuses a crop smaller than 1200×675.
4. Run `python3 scripts/fetch-news-photo.py --manifest` only for the new rows, or fetch one slug at a time. Do not re-fetch older rows just to rebuild the archive.
5. Check the saved JPEG at hero and thumbnail size, the credit line on the built article, and the alt text.

The script:

- downloads the file;
- crops to 16:9;
- refuses the image if that crop is smaller than 1200×675;
- saves `hugo-site/static/news/photos/<slug>.jpg` at 1200×675, JPEG quality 82, progressive, by downscaling only;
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
| Minimum source crop, before resize | downloaded image after 16:9 crop | at least 1200×675 |
| Article hero and desktop lead | `<slug>.jpg` | 1200×675 |
| Phones and thumbnails | `<slug>-800.jpg` | 800×450, downscaled from the hero |
| SVG fallback | `<slug>.svg` | viewBox 0 0 1200 675 |

The CSS displays these at `aspect-ratio: 16 / 9` with `object-fit: cover`. The headline rail and some cards crop further to 4:3. Do not put important detail only at the left or right edge.

SVG rules: original illustration, under about 15 KB, no headline text, no realistic faces, desk accent colours listed in the newsroom skill. The drawing must be detailed enough to read as the article’s subject at thumbnail size.

## Visual treatment

Photographs receive a light warm grade in `css/newsroom.css`: a little sepia, slightly lower saturation, slightly higher contrast. The grade is CSS only, so the committed JPEGs stay faithful to the archive file. SVG illustrations are not graded. Do not bake a heavy sepia or fake film grain into the files. The grade does not rescue a muddy or blown-out scan.

## Commit together

Commit the article, the SVG, the two JPEGs when a photo was added, and the updated `scripts/news-photos.tsv` row in the same change as the weekly slate.
