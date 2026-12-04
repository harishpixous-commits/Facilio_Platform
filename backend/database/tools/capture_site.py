#!/usr/bin/env python3
"""Capture the live facilio.com website for the Angular/.NET site: every page,
stylesheet, font, image, video and downloadable file, stored locally.

Run it on a machine with internet access, then import the capture:

    pip install beautifulsoup4
    python3 backend/database/tools/capture_site.py            # -> build/site-capture
    python3 backend/database/tools/extract_site.py build/site-capture/pages   # reads ../redirects.json too
    # restart the API (new pages are added; unedited pages refresh), then commit
    # backend/database/site and public/site-assets

What it does
  * Finds pages from /sitemap.xml (and sitemap indexes), the blog and
    Knowledge Hub sitemaps, and every same-site link on the pages it captures.
  * Saves each page's server-rendered HTML to <out>/pages/<path>/index.html
    with same-site links made relative (/pricing) and every file the page
    uses (img, srcset, video, poster, audio, CSS, fonts, icons, inline style
    url(), og:image, PDFs and other downloads) downloaded into
    public/site-assets and pointed there. Files from other hosts go to
    public/site-assets/ext/<host>/. Stylesheets are rewritten the same way,
    including the fonts and images they load.
  * Same-site iframes (interactive demos) are downloaded with their files.
    Third-party players and maps (YouTube, Vimeo, Wistia, Google Maps) stay
    embedded: they are listed in the report.
  * Writes <out>/report.json: pages captured or failed, files downloaded or
    failed, embeds kept, and links to pages that do not exist on the live site.

Files that already exist locally are not downloaded again (use --refresh).
"""
from __future__ import annotations

import argparse
import concurrent.futures as futures
import hashlib
import json
import posixpath
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from collections import deque
from pathlib import Path
from urllib.parse import quote, unquote, urljoin, urlsplit, urlunsplit

from bs4 import BeautifulSoup, Tag

REPO = Path(__file__).resolve().parents[3]
USER_AGENT = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
              '(KHTML, like Gecko) Chrome/131.0 Safari/537.36 FacilioSiteCapture/1.0')
ASSET_URL = '/site-assets'
PAGE_SKIP = re.compile(r'^/(api|app|_nuxt|site-assets|cdn-cgi|wp-admin|ghost)(/|$)|/(feed|rss)/?$|/amp/?$')
FILE_EXT = re.compile(r'\.(png|jpe?g|gif|webp|avif|svg|ico|bmp|mp4|webm|mov|m4v|mp3|wav|ogg|m4a|pdf|docx?|xlsx?|pptx?|csv|zip|'
                      r'woff2?|ttf|otf|eot|css|js|mjs|json|txt|xml|lottie|riv|glb|gltf|vtt)$', re.I)
EMBED_HOSTS = ('youtube.com', 'youtube-nocookie.com', 'youtu.be', 'vimeo.com', 'wistia', 'google.com/maps',
               'maps.google', 'loom.com', 'vidyard', 'calendly.com', 'hubspot', 'luma.com', 'lu.ma')
CSS_URL = re.compile(r'url\(\s*([\'"]?)([^\'")]+)\1\s*\)')
CSS_IMPORT = re.compile(r'@import\s+([\'"])([^\'"]+)\1')
URL_ATTRS = {
    'img': ('src', 'data-src', 'data-lazy-src'),
    'source': ('src', 'data-src'),
    'video': ('src', 'poster', 'data-src', 'data-poster'),
    'audio': ('src',),
    'track': ('src',),
    'embed': ('src',),
    'object': ('data',),
    'input': ('src',),
    'image': ('href', 'xlink:href'),
    'use': ('href', 'xlink:href'),
}
SRCSET_ATTRS = ('srcset', 'data-srcset', 'imagesrcset')
ASSET_LINK_RELS = {'stylesheet', 'icon', 'shortcut icon', 'apple-touch-icon', 'mask-icon', 'preload', 'manifest'}
IMAGE_META = {'og:image', 'og:image:url', 'og:image:secure_url', 'twitter:image', 'twitter:image:src', 'thumbnail'}


class Capture:
    def __init__(self, args: argparse.Namespace):
        self.origin = args.origin.rstrip('/')
        self.host = urlsplit(self.origin).netloc.lower()
        self.public_origin = (args.public_origin or self.origin).rstrip('/')
        self.out = Path(args.out).resolve()
        self.assets = Path(args.assets).resolve()
        self.refresh = args.refresh
        self.delay = args.delay
        self.workers = args.workers
        self.max_pages = args.max_pages
        self.follow_links = not args.no_follow
        self.include = [p.rstrip('/') for p in (args.include or [])]
        self.max_file_mb = args.max_file_mb
        self.lock = threading.Lock()
        self.files: dict[str, str] = {}          # absolute URL -> local URL
        self.file_jobs: dict[str, futures.Future] = {}
        self.pool = futures.ThreadPoolExecutor(max_workers=self.workers)
        self.redirects: dict[str, str] = {}
        self.report = {'pagesCaptured': [], 'pagesFailed': {}, 'filesDownloaded': 0, 'filesReused': 0,
                       'filesFailed': {}, 'filesSkippedTooLarge': {}, 'embedsKept': {}, 'missingLinkTargets': {}}

    # ── HTTP ─────────────────────────────────────────────────────────────

    @staticmethod
    def request_url(url: str) -> str:
        """Percent-encodes spaces and other unsafe characters (file names like 'After-Hours Request.mp3')."""
        parts = urlsplit(url)
        path = quote(unquote(parts.path), safe="/:@!$&'()*+,;=~-._")
        return urlunsplit(parts._replace(path=path))

    def get(self, url: str, binary: bool = False, attempts: int = 3):
        url = self.request_url(url)
        last: Exception | None = None
        for attempt in range(attempts):
            try:
                request = urllib.request.Request(url, headers={'User-Agent': USER_AGENT, 'Accept': '*/*'})
                with urllib.request.urlopen(request, timeout=90) as response:
                    data = response.read()
                    kind = response.headers.get('Content-Type', '')
                    final = response.geturl()
                if self.delay:
                    time.sleep(self.delay)
                return (data if binary else data.decode('utf-8', 'replace')), kind, final
            except urllib.error.HTTPError as error:
                if error.code in (404, 410, 403, 401):
                    raise
                last = error
            except Exception as error:  # timeouts, resets
                last = error
            time.sleep(1.5 * (attempt + 1))
        raise last  # type: ignore[misc]

    # ── URL helpers ──────────────────────────────────────────────────────

    def same_site(self, url: str) -> bool:
        netloc = urlsplit(url).netloc.lower()
        return netloc in (self.host, 'www.' + self.host, self.host.removeprefix('www.'))

    def page_path(self, url: str) -> str | None:
        """Absolute same-site page URL -> '/x/y' (no trailing slash), or None for files."""
        parts = urlsplit(url)
        path = unquote(parts.path) or '/'
        if FILE_EXT.search(path) or PAGE_SKIP.search(path):
            return None
        path = re.sub(r'/index\.html?$', '', path).rstrip('/') or '/'
        return path

    def local_url(self, url: str) -> tuple[str, Path]:
        """Where a file is stored and the URL pages use for it."""
        parts = urlsplit(url)
        path = unquote(parts.path) or '/'
        if path.endswith('/'):
            path += 'index'
        if self.same_site(url):
            base = path
        else:
            base = f'/ext/{parts.netloc.lower()}{path}'
        if parts.query:
            stem, ext = posixpath.splitext(base)
            base = f"{stem}__{hashlib.sha1(parts.query.encode()).hexdigest()[:10]}{ext}"
        base = posixpath.normpath(base).replace('..', '_')
        disk = self.assets / base.lstrip('/')
        return ASSET_URL + quote(base, safe="/@:+,;=&!$'()*~-._"), disk

    # ── Files ─────────────────────────────────────────────────────────────

    def file(self, raw: str, base_url: str) -> str:
        """Schedules a download and returns the local URL to write into the page."""
        raw = raw.strip()
        if not raw or raw.startswith(('data:', 'blob:', '#', 'javascript:', 'mailto:', 'tel:', 'about:')):
            return raw
        absolute = urljoin(base_url, raw)
        if not absolute.startswith(('http://', 'https://')):
            return raw
        fragment = urlsplit(absolute).fragment
        absolute = urlunsplit(urlsplit(absolute)._replace(fragment=''))
        with self.lock:
            local = self.files.get(absolute)
            if local is None:
                local, disk = self.local_url(absolute)
                self.files[absolute] = local
                self.file_jobs[absolute] = self.pool.submit(self.download, absolute, disk)
        return local + (f'#{fragment}' if fragment else '')

    def download(self, url: str, disk: Path) -> None:
        if disk.exists() and not self.refresh:
            with self.lock:
                self.report['filesReused'] += 1
            if disk.suffix.lower() == '.css':
                self.rewrite_css_file(disk, url)
            return
        try:
            data, kind, final = self.get(url, binary=True)
        except Exception as error:
            with self.lock:
                self.report['filesFailed'][url] = str(error)[:160]
            return
        if self.max_file_mb and len(data) > self.max_file_mb * 1024 * 1024:
            with self.lock:
                self.report['filesSkippedTooLarge'][url] = len(data)
            return
        disk.parent.mkdir(parents=True, exist_ok=True)
        if disk.suffix.lower() == '.css' or 'text/css' in kind:
            disk.write_text(self.rewrite_css(data.decode('utf-8', 'replace'), final), encoding='utf-8')
        elif disk.suffix.lower() in ('.html', '.htm') or 'text/html' in kind:
            disk.write_text(self.rewrite_document(data.decode('utf-8', 'replace'), final), encoding='utf-8')
        else:
            disk.write_bytes(data)
        with self.lock:
            self.report['filesDownloaded'] += 1

    def rewrite_css(self, css: str, base_url: str) -> str:
        css = CSS_IMPORT.sub(lambda m: f'@import {m.group(1)}{self.file(m.group(2), base_url)}{m.group(1)}', css)
        return CSS_URL.sub(lambda m: f'url({m.group(1)}{self.file(m.group(2), base_url)}{m.group(1)})', css)

    def rewrite_css_file(self, disk: Path, url: str) -> None:
        """Existing stylesheet: make sure the files it loads are present too."""
        text = disk.read_text(encoding='utf-8', errors='replace')
        for match in CSS_URL.finditer(text):
            target = match.group(2)
            if target.startswith(ASSET_URL):
                continue
            self.file(target, url)

    def srcset(self, value: str, base_url: str) -> str:
        out = []
        for candidate in re.split(r',\s+(?=\S)', value.strip()):
            pieces = candidate.strip().split()
            if not pieces:
                continue
            pieces[0] = self.file(pieces[0], base_url)
            out.append(' '.join(pieces))
        return ', '.join(out)

    # ── Documents ───────────────────────────────────────────────────────────

    def rewrite_document(self, html: str, url: str) -> str:
        """A standalone HTML file (same-site iframe demo): its files, scripts included."""
        soup = BeautifulSoup(html, 'html.parser')
        for script in soup.find_all('script', src=True):
            script['src'] = self.file(script['src'], url)
        self.rewrite_assets(soup, url, links_to_pages=False)
        return str(soup)

    def rewrite_assets(self, soup: BeautifulSoup, url: str, links_to_pages: bool = True) -> list[str]:
        found_pages: list[str] = []
        for el in soup.find_all(True):
            name = el.name.lower()
            for attr in URL_ATTRS.get(name, ()):
                if el.get(attr):
                    el[attr] = self.file(el[attr], url)
            for attr in SRCSET_ATTRS:
                if el.get(attr):
                    el[attr] = self.srcset(el[attr], url)
            if el.get('style') and 'url(' in el['style']:
                el['style'] = self.rewrite_css(el['style'], url)
            if name == 'style' and el.string:
                el.string = self.rewrite_css(el.string, url)
            elif name == 'link':
                rel = ' '.join(el.get('rel') or []).lower()
                as_ = (el.get('as') or '').lower()
                if el.get('href') and (rel in ASSET_LINK_RELS or rel.endswith('icon')) and not (rel == 'preload' and as_ == 'script'):
                    el['href'] = self.file(el['href'], url)
            elif name == 'meta' and (el.get('property') or el.get('name') or '').lower() in IMAGE_META and el.get('content'):
                local = self.file(el['content'], url)
                el['content'] = self.public_origin + local if local.startswith('/') else local
            elif name == 'iframe' and el.get('src'):
                target = urljoin(url, el['src'])
                if self.same_site(target):
                    el['src'] = self.file(target, url)
                else:
                    with self.lock:
                        self.report['embedsKept'].setdefault(target, []).append(urlsplit(url).path)
            elif name == 'a' and el.get('href'):
                href = el['href'].strip()
                if href.startswith(('#', 'mailto:', 'tel:', 'javascript:')):
                    continue
                target = urljoin(url, href)
                if not self.same_site(target):
                    continue
                path = self.page_path(target)
                parts = urlsplit(target)
                if path is None:
                    if FILE_EXT.search(parts.path) and not parts.path.endswith(('.html', '.htm')):
                        el['href'] = self.file(target, url)  # PDFs, sheets, downloads
                    continue
                el['href'] = quote(path, safe="/:@-._~!$&'()*+,;=") + (f'?{parts.query}' if parts.query else '') + \
                    (f'#{parts.fragment}' if parts.fragment else '')
                if links_to_pages:
                    found_pages.append(path)
        return found_pages

    def capture_page(self, path: str) -> list[str]:
        url = self.origin + quote(path if path == '/' else path + '/', safe="/:@-._~!$&'()*+,;=")
        try:
            html, kind, final = self.get(url)
        except urllib.error.HTTPError as error:
            with self.lock:
                self.report['pagesFailed'][path] = f'HTTP {error.code}'
            return []
        except Exception as error:
            with self.lock:
                self.report['pagesFailed'][path] = str(error)[:160]
            return []
        if 'html' not in kind:
            return []
        final_path = self.page_path(final)
        if final_path and final_path != path and self.same_site(final):
            with self.lock:
                self.redirects[path] = final_path
            return [final_path]

        soup = BeautifulSoup(html, 'html.parser')
        links = self.rewrite_assets(soup, final)
        folder = self.out / 'pages' / path.strip('/')
        folder.mkdir(parents=True, exist_ok=True)
        (folder / 'index.html').write_text(str(soup), encoding='utf-8')
        with self.lock:
            self.report['pagesCaptured'].append(path)
        return links

    # ── Discovery ──────────────────────────────────────────────────────────

    def sitemap_pages(self) -> list[str]:
        pages: list[str] = []
        queue = deque([f'{self.origin}/sitemap.xml', f'{self.origin}/blog/sitemap.xml', f'{self.origin}/learn/sitemap.xml'])
        seen: set[str] = set()
        while queue:
            url = queue.popleft()
            if url in seen:
                continue
            seen.add(url)
            try:
                text, _, _ = self.get(url)
            except Exception:
                continue
            for loc in re.findall(r'<loc>\s*([^<\s]+)\s*</loc>', text):
                loc = loc.replace('&amp;', '&')
                if loc.endswith('.xml'):
                    queue.append(loc)
                elif self.same_site(loc):
                    path = self.page_path(loc)
                    if path:
                        pages.append(path)
        return pages

    def wanted(self, path: str) -> bool:
        return not self.include or any(path == p or path.startswith(p + '/') for p in self.include)

    def run(self) -> None:
        start = [p for p in dict.fromkeys(['/'] + self.sitemap_pages()) if self.wanted(p)]
        print(f'{len(start)} pages in the sitemaps', flush=True)
        known = set(start)
        queue = deque(start)
        captured = 0
        page_pool = futures.ThreadPoolExecutor(max_workers=max(1, self.workers // 2))
        while queue:
            batch = []
            while queue and (not self.max_pages or captured + len(batch) < self.max_pages):
                batch.append(queue.popleft())
            if not batch:
                break
            for path, links in zip(batch, page_pool.map(self.capture_page, batch)):
                captured += 1
                print(f'[{captured}] {path}', flush=True)
                if not self.follow_links:
                    continue
                for link in links:
                    if link not in known and self.wanted(link):
                        known.add(link)
                        queue.append(link)
        page_pool.shutdown()

        # Wait for every file, including files found inside stylesheets while waiting.
        while True:
            with self.lock:
                pending = [job for job in self.file_jobs.values() if not job.done()]
            if not pending:
                break
            futures.wait(pending)
        self.pool.shutdown()

        captured_set = set(self.report['pagesCaptured'])
        for path, reason in self.report['pagesFailed'].items():
            if reason.startswith('HTTP 404') or reason.startswith('HTTP 410'):
                self.report['missingLinkTargets'][path] = reason
        self.report['pagesCaptured'].sort()
        self.out.mkdir(parents=True, exist_ok=True)
        self.report['redirects'] = self.redirects
        (self.out / 'report.json').write_text(json.dumps(self.report, indent=1), encoding='utf-8')
        # Old addresses the live site redirects; the importer adds them to the site settings.
        (self.out / 'redirects.json').write_text(json.dumps(self.redirects, indent=1, sort_keys=True), encoding='utf-8')
        print(json.dumps({
            'pages': len(captured_set), 'pagesFailed': len(self.report['pagesFailed']),
            'filesDownloaded': self.report['filesDownloaded'], 'filesReused': self.report['filesReused'],
            'filesFailed': len(self.report['filesFailed']), 'embedsKept': len(self.report['embedsKept']),
            'report': str(self.out / 'report.json')
        }, indent=1))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--origin', default='https://facilio.com', help='site to capture')
    parser.add_argument('--public-origin', default='https://facilio.com',
                        help='origin used in og:image and twitter:image URLs')
    parser.add_argument('--out', default=str(REPO / 'build' / 'site-capture'), help='capture folder (pages + report)')
    parser.add_argument('--assets', default=str(REPO / 'public' / 'site-assets'), help='where files are stored')
    parser.add_argument('--include', nargs='*', help='only these path prefixes, e.g. /templates /blog')
    parser.add_argument('--max-pages', type=int, default=0, help='stop after this many pages (0 = all)')
    parser.add_argument('--workers', type=int, default=8, help='parallel downloads')
    parser.add_argument('--delay', type=float, default=0.1, help='pause after each request, seconds')
    parser.add_argument('--max-file-mb', type=float, default=0, help='skip files larger than this (0 = no limit)')
    parser.add_argument('--no-follow', action='store_true', help='only sitemap pages, do not follow links')
    parser.add_argument('--refresh', action='store_true', help='download files again even if present')
    args = parser.parse_args()
    try:
        Capture(args).run()
    except KeyboardInterrupt:
        sys.exit(130)


if __name__ == '__main__':
    main()
