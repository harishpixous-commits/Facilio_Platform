#!/usr/bin/env python3
"""Compare our website with the live facilio.com, page by page, pixel by pixel.

Run on a machine with internet access, with our site running (API + Angular,
or `npx ng serve` behind the API), after `npm run site:capture`:

    pip install playwright pillow && python3 -m playwright install chromium
    python3 backend/database/tools/compare_site.py --ours http://localhost:5000
    # optional: --paths /pricing /about   --widths 1440 390   --threshold 0.5
    # (set CHROME_PATH to use an installed Chrome instead of Playwright's)

For each page and width it takes a full-page screenshot of the live page and of
ours (animations, transitions, carets and videos frozen, cookie banners and
chat widgets hidden), then counts the pixels that differ.

Output in build/site-compare/:
  report.html   every page and width, worst first: difference %, height
                difference, and live / ours / diff images side by side
  report.json   the same as data
  <page>/<width>-live.png, -ours.png, -diff.png (differences in red)

Pages listed in our seed (backend/database/site/pages) are compared by
default; with --sitemap, every page in the live sitemap is checked and pages we
do not have yet are listed as missing.
"""
from __future__ import annotations

import argparse
import html
import os
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
PAGES = ROOT / 'backend' / 'database' / 'site' / 'pages'
OUT = ROOT / 'build' / 'site-compare'

FREEZE = """
*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; scroll-behavior: auto !important; }
video { visibility: hidden !important; }
#hubspot-messages-iframe-container, #onetrust-banner-sdk, .cookie-banner, [id*="cookie"], iframe[src*="chat"] { display: none !important; }
"""


def seed_paths() -> list[str]:
    return sorted('/' if f.stem == 'index' else '/' + f.stem.replace('--', '/') for f in PAGES.glob('*.json'))


def sitemap_paths(live: str) -> list[str]:
    def urls(url: str) -> list[str]:
        with urllib.request.urlopen(url, timeout=30) as r:
            text = r.read().decode('utf-8', 'replace')
        locs = re.findall(r'<loc>\s*([^<]+?)\s*</loc>', text)
        if '<sitemapindex' in text:
            return [u for child in locs for u in urls(child)]
        return locs
    out = set()
    for u in urls(live.rstrip('/') + '/sitemap.xml'):
        path = re.sub(r'^https?://[^/]+', '', u).rstrip('/') or '/'
        out.add(path)
    return sorted(out)


def shoot(page, url: str, path: Path) -> tuple[bool, str]:
    try:
        page.goto(url, wait_until='networkidle', timeout=60000)
    except Exception as e:  # slow third-party scripts: take what has loaded
        if 'Timeout' not in str(e):
            return False, str(e)[:200]
    page.add_style_tag(content=FREEZE)
    # Scroll through once so lazy images load, then back to the top.
    page.evaluate("""async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } window.scrollTo(0, 0); }""")
    page.wait_for_timeout(800)
    page.screenshot(path=str(path), full_page=True)
    return True, ''


def diff(live: Path, ours: Path, out: Path) -> dict:
    from PIL import Image, ImageChops
    a = Image.open(live).convert('RGB')
    b = Image.open(ours).convert('RGB')
    w, h = max(a.width, b.width), max(a.height, b.height)
    canvas_a = Image.new('RGB', (w, h), (255, 255, 255)); canvas_a.paste(a, (0, 0))
    canvas_b = Image.new('RGB', (w, h), (255, 255, 255)); canvas_b.paste(b, (0, 0))
    delta = ImageChops.difference(canvas_a, canvas_b).convert('L').point(lambda v: 255 if v > 24 else 0)
    changed = sum(1 for v in delta.getdata() if v)
    overlay = Image.blend(canvas_a, Image.new('RGB', (w, h), (255, 255, 255)), 0.7)
    overlay.paste(Image.new('RGB', (w, h), (220, 38, 38)), mask=delta)
    overlay.save(out)
    return {'percent': round(100 * changed / (w * h), 2), 'liveHeight': a.height, 'oursHeight': b.height}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--live', default='https://facilio.com')
    ap.add_argument('--ours', required=True, help='Base address of our running site, e.g. http://localhost:5000')
    ap.add_argument('--paths', nargs='*', help='Only these pages')
    ap.add_argument('--sitemap', action='store_true', help='Check every page in the live sitemap')
    ap.add_argument('--widths', nargs='*', type=int, default=[1440, 768, 390])
    ap.add_argument('--threshold', type=float, default=0.5, help='Difference %% above which a page is listed as different')
    args = ap.parse_args()

    from playwright.sync_api import sync_playwright

    ours_set = set(seed_paths())
    paths = args.paths or (sitemap_paths(args.live) if args.sitemap else sorted(ours_set))
    missing = [p for p in paths if p not in ours_set]
    compare = [p for p in paths if p in ours_set]
    OUT.mkdir(parents=True, exist_ok=True)
    results = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None)
        for width in args.widths:
            ctx = browser.new_context(viewport={'width': width, 'height': 900}, device_scale_factor=1, reduced_motion='reduce')
            page = ctx.new_page()
            for path in compare:
                folder = OUT / (path.strip('/').replace('/', '__') or 'home')
                folder.mkdir(parents=True, exist_ok=True)
                live_png, ours_png, diff_png = folder / f'{width}-live.png', folder / f'{width}-ours.png', folder / f'{width}-diff.png'
                ok_live, err_live = shoot(page, args.live.rstrip('/') + path + ('/' if path != '/' else ''), live_png)
                ok_ours, err_ours = shoot(page, args.ours.rstrip('/') + path, ours_png)
                row = {'path': path, 'width': width}
                if ok_live and ok_ours:
                    row.update(diff(live_png, ours_png, diff_png))
                else:
                    row['error'] = err_live or err_ours
                results.append(row)
                print(f"{width:>5} {path:<60} {row.get('percent', 'error')}", flush=True)
            ctx.close()
        browser.close()

    results.sort(key=lambda r: -(r.get('percent') or 100))
    (OUT / 'report.json').write_text(json.dumps({'results': results, 'missing': missing}, indent=1))
    rows = []
    for r in results:
        folder = r['path'].strip('/').replace('/', '__') or 'home'
        status = 'error' if 'error' in r else ('different' if r['percent'] > args.threshold else 'same')
        imgs = '' if 'error' in r else ''.join(
            f'<a href="{folder}/{r["width"]}-{k}.png"><img loading="lazy" src="{folder}/{r["width"]}-{k}.png" alt="{k}"></a>' for k in ('live', 'ours', 'diff'))
        detail = html.escape(r.get('error', '')) or f"{r['percent']}% of pixels differ · height live {r['liveHeight']} / ours {r['oursHeight']}"
        rows.append(f'<tr class="{status}"><td>{html.escape(r["path"])}</td><td>{r["width"]}</td><td>{detail}</td><td class="imgs">{imgs}</td></tr>')
    different = sum(1 for r in results if 'error' in r or r['percent'] > args.threshold)
    (OUT / 'report.html').write_text(f"""<!doctype html><meta charset="utf-8"><title>Website comparison</title>
<style>body{{font:14px Inter,system-ui,sans-serif;margin:24px;color:#111827}} table{{border-collapse:collapse;width:100%}} td{{border-top:1px solid #e5e7eb;padding:8px;vertical-align:top}}
tr.different td:first-child{{border-left:4px solid #dc2626}} tr.same td:first-child{{border-left:4px solid #15803d}} tr.error td:first-child{{border-left:4px solid #a27d17}}
.imgs img{{width:180px;max-height:420px;object-fit:cover;object-position:top;border:1px solid #e5e7eb;margin-right:6px}}</style>
<h1>Our site vs {html.escape(args.live)}</h1>
<p>{len(results)} comparisons, {different} above {args.threshold}% difference. Pages on the live site we do not have yet: {len(missing)}.</p>
{'<details><summary>Missing pages</summary><pre>' + html.escape(chr(10).join(missing)) + '</pre></details>' if missing else ''}
<table>{''.join(rows)}</table>""")
    print(f'\n{different} of {len(results)} comparisons differ by more than {args.threshold}%. Missing pages: {len(missing)}. Report: {OUT / "report.html"}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
