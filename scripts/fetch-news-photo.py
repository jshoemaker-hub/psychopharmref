#!/usr/bin/env python3
"""
Add a free-licence photo to a Newsroom piece, with its credit.

    python3 scripts/fetch-news-photo.py --manifest            # every row of scripts/news-photos.tsv
    python3 scripts/fetch-news-photo.py <slug> "commons:File:Name.jpg" [--focus 0.3] [--alt "…"]
    python3 scripts/fetch-news-photo.py <slug> awm:H19367 --alt "…"
    python3 scripts/fetch-news-photo.py <slug> parismusees:94515 --box 240,232,2258,1676 --alt "…"
    python3 scripts/fetch-news-photo.py --small               # make any missing -800.jpg copies

For each image it:
  1. reads the licence and author from the source (Wikimedia Commons API, the
     Australian War Memorial item page, or a Paris Musées item page) and refuses
     anything that is not public domain, CC0, CC BY or CC BY-SA;
  2. downloads it, optionally crops to --box left,top,right,bottom in source pixels,
     then crops to 16:9 around --focus (0 = keep the top, 1 = the bottom),
     refuses the image if that crop is smaller than 1200x675 (no upscaling),
     and saves hugo-site/static/news/photos/<slug>.jpg at 1200x675, plus <slug>-800.jpg
     at 800x450 for phones and thumbnails;
  3. writes photo / photoAlt / photoCredit / photoCreditUrl / photoLicense into the
     front matter of hugo-site/content/news/<slug>.html (the illustrated cover stays as
     the fallback and is used again if the photo lines are removed).

Needs Pillow (pip3 install pillow certifi) and normal internet access. certifi supplies the
web certificates that python.org builds of Python on macOS lack.
"""
import argparse, html, io, json, os, re, ssl, sys, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, 'hugo-site', 'content', 'news')
PHOTOS = os.path.join(ROOT, 'hugo-site', 'static', 'news', 'photos')
MANIFEST = os.path.join(ROOT, 'scripts', 'news-photos.tsv')
# Hero files are 1200x675. A smaller 16:9 crop would have to be upscaled.
MIN_CROP_W = 1200
MIN_CROP_H = 675
UA = 'PsychoPharmRef-newsroom/1.0 (https://psychopharmref.com; jshoemakerhwc@gmail.com)'
OK_LICENCE = re.compile(r'^(public domain|pd\b|cc0|cc[ -]by(-sa)?[ -]\d)', re.I)


try:
    import certifi
    SSL_CTX = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    SSL_CTX = ssl.create_default_context()


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    last = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60, context=SSL_CTX) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            last = e
            if e.code != 429 or attempt == 3:
                raise
            import time
            time.sleep(4 * (attempt + 1))
        except urllib.error.URLError as e:
            if isinstance(e.reason, ssl.SSLCertVerificationError):
                sys.exit('  ✗ Python cannot verify web certificates. Run:  pip3 install certifi  and try again.')
            raise
    raise last


def strip_tags(s):
    return html.unescape(re.sub(r'<[^>]+>', '', s or '')).strip()


def from_commons(title, original=False):
    api = ('https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo'
           '&iiprop=url|extmetadata&iiurlwidth=2000&titles=' + urllib.parse.quote(title))
    pages = json.loads(get(api))['query']['pages']
    page = next(iter(pages.values()))
    if 'imageinfo' not in page:
        sys.exit(f'  ✗ {title}: not found on Commons')
    info = page['imageinfo'][0]
    meta = {k: v.get('value', '') for k, v in info.get('extmetadata', {}).items()}
    licence = strip_tags(meta.get('LicenseShortName'))
    artist = strip_tags(meta.get('Artist')) or 'Unknown author'
    artist = re.sub(r'\s+', ' ', artist)[:90]
    # A crop box is measured on the original file, so download that file rather than the 2000 px thumb.
    image = info['url'] if original else (info.get('thumburl') or info['url'])
    return {
        'image': image,
        'licence': licence,
        'credit': f'{artist} / Wikimedia Commons',
        'page': info['descriptionurl'],
    }


def from_awm(item):
    page = f'https://www.awm.gov.au/collection/{item}'
    text = get(page).decode('utf-8', 'replace')
    if not re.search(r'public\s+domain', text, re.I):
        sys.exit(f'  ✗ AWM {item}: page does not say public domain')
    m = re.search(r'<meta[^>]+property="og:image"[^>]+content="([^"]+)"', text) or \
        re.search(r'<meta[^>]+content="([^"]+)"[^>]+property="og:image"', text)
    if not m:
        sys.exit(f'  ✗ AWM {item}: no image found on the item page')
    return {'image': html.unescape(m.group(1)), 'licence': 'Public domain',
            'credit': f'Australian War Memorial {item}', 'page': page}


def from_parismusees(node):
    page = f'https://www.parismuseescollections.paris.fr/fr/node/{node}'
    text = get(page).decode('utf-8', 'replace')
    # The item page itself must carry the CC0 dedication. A free tag elsewhere is not enough.
    if 'creativecommons.org/publicdomain/zero/1.0/' not in text or 'class="licence cc0">CC0' not in text:
        sys.exit(f'  ✗ Paris Musées {node}: item page does not state CC0')
    m = re.search(r'/styles/[^/]+/public/(atoms/images/[^"\']+\.(?:jpg|jpeg|png))', text, re.I)
    if not m:
        sys.exit(f'  ✗ Paris Musées {node}: no image found on the item page')
    artist = 'Unknown author'
    am = re.search(r'Auteur\(s\).*?<a href="[^"]+">([^<]+)</a>', text, re.S)
    if am:
        artist = re.sub(r'\s+', ' ', html.unescape(am.group(1)))[:90]
    canon = re.search(r'rel="canonical" href="([^"]+)"', text)
    return {
        'image': 'https://www.parismuseescollections.paris.fr/sites/default/files/' + m.group(1),
        'licence': 'CC0',
        'credit': f'{artist} / Paris Musées, Musée Carnavalet',
        'page': canon.group(1) if canon else page,
    }


def parse_box(box):
    if not box:
        return None
    parts = [int(p) for p in str(box).split(',')]
    if len(parts) != 4:
        sys.exit(f'  ✗ crop box must be left,top,right,bottom; got {box}')
    left, top, right, bottom = parts
    if right <= left or bottom <= top:
        sys.exit(f'  ✗ crop box is empty: {box}')
    return left, top, right, bottom


def save_photo(url, slug, focus, box=None):
    from PIL import Image
    im = Image.open(io.BytesIO(get(url))).convert('RGB')
    source_size = im.size
    if box:
        left, top, right, bottom = box
        if left < 0 or top < 0 or right > im.width or bottom > im.height:
            print(f'  ✗ {slug}: crop box {box} is outside the {im.width}x{im.height} source')
            return None
        im = im.crop(box)
    w, h = im.size
    tw, th = 16, 9
    if w / h > tw / th:                      # too wide: crop the sides, centred
        nw = round(h * tw / th)
        x = (w - nw) // 2
        im = im.crop((x, 0, x + nw, h))
    else:                                    # too tall: crop top/bottom around focus
        nh = round(w * th / tw)
        y = round((h - nh) * min(max(focus, 0), 1))
        im = im.crop((0, y, w, y + nh))
    if im.width < MIN_CROP_W or im.height < MIN_CROP_H:
        print(f'  ✗ {slug}: 16:9 crop is {im.width}x{im.height}; need at least {MIN_CROP_W}x{MIN_CROP_H} with no upscaling')
        return None
    print(f'  · {slug}: source {source_size[0]}x{source_size[1]}, 16:9 crop {im.width}x{im.height}')
    if im.size != (MIN_CROP_W, MIN_CROP_H):
        im = im.resize((MIN_CROP_W, MIN_CROP_H), Image.LANCZOS)
    os.makedirs(PHOTOS, exist_ok=True)
    out = os.path.join(PHOTOS, slug + '.jpg')
    im.save(out, 'JPEG', quality=82, optimize=True, progressive=True)
    save_small(out)
    return out


def save_small(path):
    """Write <slug>-800.jpg beside the full photo. Phones and the front-page
    thumbnails load this copy (list.json adds it to the feed when it exists)."""
    from PIL import Image
    small = path[:-4] + '-800.jpg'
    Image.open(path).resize((800, 450), Image.LANCZOS).save(
        small, 'JPEG', quality=78, optimize=True, progressive=True)
    return small


def write_front_matter(slug, fields):
    path = os.path.join(CONTENT, slug + '.html')
    src = open(path, encoding='utf-8').read()
    m = re.match(r'---\n(.*?)\n---\n', src, re.S)
    if not m:
        sys.exit(f'  ✗ {slug}: no front matter')
    fm = [l for l in m.group(1).split('\n') if not re.match(r'photo\w*:', l)]
    i = next((n for n, l in enumerate(fm) if l.startswith('coverAlt:')), len(fm) - 1) + 1
    fm[i:i] = [f'{k}: {json.dumps(v, ensure_ascii=False)}' for k, v in fields.items()]
    open(path, 'w', encoding='utf-8').write('---\n' + '\n'.join(fm) + '\n---\n' + src[m.end():])


def run(slug, source, focus, alt, box=None):
    if not os.path.exists(os.path.join(CONTENT, slug + '.html')):
        sys.exit(f'  ✗ {slug}: no such newsroom piece')
    kind, _, ref = source.partition(':')
    box = parse_box(box)
    if kind == 'commons':
        info = from_commons(ref, original=bool(box))
    elif kind == 'awm':
        info = from_awm(ref)
    elif kind == 'parismusees':
        info = from_parismusees(ref)
    else:
        info = None
    if not info:
        sys.exit(f'  ✗ {slug}: unknown source "{source}"')
    if not OK_LICENCE.match(info['licence']):
        print(f'  ✗ {slug}: licence "{info["licence"]}" is not free to reuse; keeping the illustration')
        return False
    if not save_photo(info['image'], slug, focus, box):
        return False
    write_front_matter(slug, {
        'photo': f'/news/photos/{slug}.jpg',
        'photoAlt': alt,
        'photoCredit': info['credit'],
        'photoCreditUrl': info['page'],
        'photoLicense': info['licence'],
    })
    print(f'  ✓ {slug}: {info["credit"]} ({info["licence"]})')
    return True


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('slug', nargs='?')
    ap.add_argument('source', nargs='?')
    ap.add_argument('--focus', type=float, default=0.5)
    ap.add_argument('--box', default='', help='optional source crop left,top,right,bottom before the 16:9 crop')
    ap.add_argument('--alt', default='')
    ap.add_argument('--manifest', action='store_true')
    ap.add_argument('--small', action='store_true')
    a = ap.parse_args()
    if a.small:
        for name in sorted(os.listdir(PHOTOS)):
            if name.endswith('.jpg') and not name.endswith('-800.jpg') and not name.startswith('._') \
                    and not os.path.exists(os.path.join(PHOTOS, name[:-4] + '-800.jpg')):
                print('  +', os.path.basename(save_small(os.path.join(PHOTOS, name))))
    elif a.manifest:
        done = 0
        for line in open(MANIFEST, encoding='utf-8'):
            if not line.strip() or line.startswith('#'):
                continue
            parts = line.rstrip('\n').split('\t')
            if len(parts) not in (4, 5):
                print(f'  ✗ manifest row needs 4 or 5 tab-separated fields: {line.strip()}')
                continue
            slug, source, focus, alt = parts[:4]
            box = parts[4] if len(parts) == 5 else ''
            try:
                done += bool(run(slug, source, float(focus), alt, box))
            except SystemExit as e:
                print(e)
            except Exception as e:
                print(f'  ✗ {slug}: {e}')
        print(f'{done} photo(s) added.')
        if not done:
            sys.exit(1)
    elif a.slug and a.source:
        if not a.alt:
            ap.error('--alt is required')
        run(a.slug, a.source, a.focus, a.alt, a.box)
    else:
        ap.print_help()


if __name__ == '__main__':
    main()
