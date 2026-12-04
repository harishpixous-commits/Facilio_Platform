#!/usr/bin/env python3
"""Turn a server-rendered facilio.com export into the site seed the API imports.

Usage:
    python3 backend/database/tools/extract_site.py <export-dir> [<out-dir>]

<export-dir> holds one index.html per page (the layout the old public/mirror
folder used: index.html, pricing/index.html, product/cmms-software/index.html ...).
<out-dir> defaults to backend/database/site and receives:

    pages/<slug>.json   one record per page: path, title, head tags, styles,
                        layout wrapper and the body HTML the Angular site renders
    navigation.json     the header menus as structured data (Platform, Resources,
                        Demos, Customers, Company) for the Angular header
    settings.json       announcement bar, header buttons, agents, analytics

The API seeds MySQL from these files on first start (SiteSeeder) and serves
them read-only when no database is configured. Re-run the tool and restart the
API with Site:ReseedFromFiles=true to replace the stored pages.
"""
from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

from bs4 import BeautifulSoup, Comment, NavigableString, Tag

ASSET_PREFIX = '/site-assets/'
LEGACY_ASSET_PREFIX = '/mirror-assets/'

# Head tags that belong to the document rather than to a page.
SKIP_META = {'viewport', 'encoding', 'content-type'}
SKIP_LINK_RELS = {'preload', 'preconnect', 'dns-prefetch', 'webmention', 'stylesheet'}


def clean_path(href: str) -> str:
    """/mirror/x/y/index.html#a -> /x/y#a ; /mirror/index.html -> /"""
    m = re.match(r'^/mirror(/[^?#]*?)?/?(?:index\.html)?([?#].*)?$', href)
    if not m:
        return href
    path = (m.group(1) or '').rstrip('/')
    if path.endswith('/index.html'):
        path = path[: -len('/index.html')]
    return (path or '/') + (m.group(2) or '')


def rewrite_urls(html: str) -> str:
    html = html.replace(LEGACY_ASSET_PREFIX, ASSET_PREFIX)
    # facilio.com's resize proxy (/_img/<path>.<width>.webp) is not part of the export; use the original file.
    html = re.sub(r'/_img(/site-assets/[^"\'\s)]+?\.(?:webp|png|jpe?g))\.\d+\.webp', r'\1', html)
    return re.sub(r'(["\'(\s])(/mirror(?:/[^"\'\s)>]*)?)',
                  lambda m: m.group(1) + clean_path(m.group(2)), html)


def page_path(file: Path, root: Path) -> str:
    rel = file.parent.relative_to(root).as_posix()
    return '/' if rel in ('', '.') else '/' + rel


def slug_for(path: str) -> str:
    # ':' is not allowed in Windows file names.
    return 'index' if path == '/' else path.strip('/').replace('/', '--').replace(':', '_')


PUBLIC = Path(os.environ.get('SITE_PUBLIC_DIR') or Path(__file__).resolve().parents[3] / 'public')


def local_exists(url: str) -> bool:
    from urllib.parse import unquote
    return url.startswith('/') and (PUBLIC / unquote(url.split('?')[0].split('#')[0]).lstrip('/')).is_file()


def strip_noise(node: Tag) -> None:
    """Remove scripts, inline handlers, analytics noscripts and Vue comments."""
    for el in node.find_all(['script', 'noscript']):
        el.decompose()
    for el in node.select('.pswp'):
        el.decompose()
    for c in node.find_all(string=lambda s: isinstance(s, Comment)):
        c.extract()
    for el in node.find_all(True):
        for attr in [a for a in el.attrs if a.lower().startswith('on')]:
            del el.attrs[attr]


def extract_head(soup: BeautifulSoup) -> dict:
    head = soup.head
    title = (head.title.string or '').strip() if head and head.title else ''
    meta, links, styles, inline = [], [], [], []
    description = ''
    for el in head.find_all('meta') if head else []:
        name = el.get('name') or el.get('property') or el.get('http-equiv')
        if not name or not el.get('content') and el.get('content') != '':
            continue
        if el.get('data-hid') in SKIP_META or name.lower() in SKIP_META or el.has_attr('charset'):
            continue
        key = 'property' if el.get('property') else 'name'
        if name == 'description':
            description = el['content']
        meta.append({key: name, 'content': el.get('content', '').replace(LEGACY_ASSET_PREFIX, ASSET_PREFIX)})
    canonical = ''
    for el in head.find_all('link') if head else []:
        rel = ' '.join(el.get('rel') or [])
        href = el.get('href', '')
        if rel == 'stylesheet':
            styles.append(href.replace(LEGACY_ASSET_PREFIX, ASSET_PREFIX))
            continue
        if rel in SKIP_LINK_RELS:
            continue
        if rel == 'canonical':
            canonical = href
            continue
        link = {'rel': rel, 'href': href.replace(LEGACY_ASSET_PREFIX, ASSET_PREFIX)}
        for extra in ('hreflang', 'type', 'sizes'):
            if el.get(extra):
                link[extra] = el[extra]
        links.append(link)
    for el in head.find_all('style') if head else []:
        css = el.string or ''
        if css.strip():
            inline.append(css.strip())
    schema = [s.string.strip() for s in (head.find_all('script', type='application/ld+json') if head else [])
              if s.string and s.string.strip()]
    return {
        'title': title,
        'description': description,
        'canonical': canonical,
        'meta': meta,
        'links': links,
        'styles': styles,
        'inlineCss': '\n'.join(inline).replace(LEGACY_ASSET_PREFIX, ASSET_PREFIX),
        'jsonLd': schema,
    }


def extract_page(file: Path, root: Path) -> dict:
    soup = BeautifulSoup(file.read_text(encoding='utf-8'), 'html.parser')
    head = extract_head(soup)
    path = page_path(file, root)

    layout_root = soup.select_one('#__layout')
    if layout_root is not None:
        layout = next(k for k in layout_root.children if isinstance(k, Tag))
        template = 'standard'
    else:
        # Ghost-built article pages: body is the layout.
        layout = soup.body
        template = 'article'

    strip_noise(layout)
    has_announcement = False
    has_header = False
    for child in list(layout.children):
        if not isinstance(child, Tag):
            continue
        classes = child.get('class') or []
        if child.name == 'aside' and 'evb' in classes:
            has_announcement = True
            child.decompose()
        elif any(c in classes for c in ('fc-navbar', 'fcn-navbar', 'gh-head')):
            has_header = True
            child.decompose()
        elif child.name == 'style' and template == 'article':
            head['inlineCss'] = (head['inlineCss'] + '\n' + (child.string or '')).strip()
            child.decompose()

    if template == 'article':
        # The Ghost theme repeats its own header inside the page; the Angular header replaces it.
        for nested in layout.select('.fcn-navbar, .gh-head'):
            nested.decompose()
        has_announcement = True  # article pages join the standard chrome
        layout_class = ' '.join(['site-article'] + (soup.body.get('class') or []))
        layout_attrs = {}
        # A capture brings the Ghost theme's own stylesheets; the first export did not,
        # and site.css + site-article.css stand in for them.
        theme = [s for s in head['styles'] if local_exists(s)]
        head['styles'] = theme or [ASSET_PREFIX + 'site.css', ASSET_PREFIX + 'site-article.css']
    else:
        layout_class = ' '.join(layout.get('class') or [])
        layout_attrs = {k: v for k, v in layout.attrs.items() if k.startswith('data-')}
        head['styles'] = [ASSET_PREFIX + 'site.css' if s.endswith('/mirror.css') else s
                          for s in head['styles']]
        if not any(local_exists(s) for s in head['styles']):
            head['styles'] = [ASSET_PREFIX + 'site.css']
        if not has_header:
            template = 'landing'

    body_html = ''.join(str(c) for c in layout.children
                        if not (isinstance(c, NavigableString) and not c.strip()))
    body_html = rewrite_urls(body_html)

    return {
        'path': path,
        'template': template,
        'showAnnouncement': has_announcement,
        'showHeader': has_header or template == 'article',
        'layoutClass': layout_class,
        'layoutAttrs': layout_attrs,
        **head,
        'bodyHtml': body_html,
    }


# ── Navigation ──────────────────────────────────────────────────────────────

def text(el: Tag | None) -> str:
    return re.sub(r'\s+', ' ', el.get_text(' ', strip=True)).strip() if el else ''


def img_src(el: Tag | None) -> str:
    img = el.find('img') if el else None
    return img['src'].replace(LEGACY_ASSET_PREFIX, ASSET_PREFIX) if img and img.get('src') else ''


def nav_link(a: Tag) -> dict:
    tile = a.select_one('.mm-tile')
    badge = a.select_one('.mm-badge')
    link = {
        'name': text(a.select_one('.mm-name')) or text(a),
        'description': text(a.select_one('.mm-desc')),
        'href': clean_path(a.get('href', '')),
        'icon': img_src(tile) if tile else img_src(a),
    }
    if badge is not None and link['name'].endswith(' ' + text(badge)):
        link['name'] = link['name'][: -len(text(badge)) - 1]
    if tile is not None:
        modifier = [c for c in tile.get('class', []) if c.startswith('mm-tile--')]
        if modifier:
            link['tile'] = modifier[0].replace('mm-tile--', '')
    if badge is not None:
        link['badge'] = text(badge)
        kind = [c for c in badge.get('class', []) if c.startswith('mm-badge--')]
        link['badgeKind'] = kind[0].replace('mm-badge--', '') if kind else 'new'
    img = (tile or a).find('img')
    if img is not None and img.get('width'):
        link['iconSize'] = int(img['width'])
    return link


def extract_navigation(file: Path) -> list[dict]:
    soup = BeautifulSoup(file.read_text(encoding='utf-8'), 'html.parser')
    navbar = soup.select_one('div.fc-navbar')
    desktop = navbar.select('.fc-nav-desktop .fc-nav-list > .fc-nav-item')
    panels = [p for p in navbar.select('.fc-accordion-panel') if p.select_one('.mm')]
    items, panel_index = [], 0
    for li in desktop:
        link = li.select_one('.fc-nav-link')
        if link is None:
            continue
        label = text(link)
        if link.name == 'a':
            items.append({'label': label, 'href': clean_path(link.get('href', ''))})
            continue
        mm = panels[panel_index].select_one('.mm')
        panel_index += 1
        groups = mm.select(':scope > .mm-group')
        if not groups:
            items.append({'label': label, 'links': [nav_link(a) for a in mm.select(':scope > a.mm-item')]})
            continue
        out_groups = []
        for group in groups:
            sections = []
            for section in group.select(':scope > .mm-section'):
                toggle = section.select_one('.mm-toggle')
                badge = toggle.select_one('.mm-badge')
                panel = section.select_one('.mm-panel')
                links, agents = [], []
                for child in panel.find_all(recursive=False):
                    cls = child.get('class') or []
                    if 'mm-item' in cls:
                        links.append(nav_link(child))
                    elif 'mm-agent' in cls:
                        agent = nav_link(child.select_one('a.mm-item'))
                        agent['pages'] = [{'name': text(a), 'href': clean_path(a.get('href', ''))}
                                          for a in child.select('.mm-pages a.mm-page')]
                        agents.append(agent)
                more = panel.select_one('a.mm-more')
                sections.append({
                    'label': text(toggle.select_one('.mm-label')),
                    'icon': first_icon(toggle),
                    **({'badge': text(badge), 'badgeKind': next((c.replace('mm-badge--', '') for c in badge.get('class', []) if c.startswith('mm-badge--')), 'new')} if badge else {}),
                    'links': links,
                    **({'agents': agents} if agents else {}),
                    **({'more': {'label': text(more).replace(text(more.select_one('.mm-sr')), '').strip() or 'Learn more',
                                 'srLabel': text(more.select_one('.mm-sr')),
                                 'href': clean_path(more.get('href', ''))}} if more else {}),
                })
            overline = group.select_one('.mm-overline')
            out_groups.append({
                'overline': text(overline),
                'ruled': 'mm-group--ruled' in (group.get('class') or []),
                'sections': sections,
            })
        items.append({'label': label, 'groups': out_groups})
    return items


def first_icon(toggle: Tag) -> str:
    img = next((i for i in toggle.find_all('img') if 'mm-chevron' not in (i.get('class') or [])), None)
    return img['src'].replace(LEGACY_ASSET_PREFIX, ASSET_PREFIX) if img else ''


def extract_settings(file: Path) -> dict:
    soup = BeautifulSoup(file.read_text(encoding='utf-8'), 'html.parser')
    evb = soup.select_one('aside.evb')
    cta = soup.select_one('.fc-desktop-actions a.fc-cta:not(.fc-cta-secondary)')
    contact = soup.select_one('.fc-desktop-actions a.fc-cta-secondary')
    pricing = soup.select_one('.fc-desktop-actions a.fc-nav-action')
    logo = soup.select_one('.fc-logo img')
    title = evb.select_one('.evb__title') if evb else None
    copy = evb.select_one('.evb__copy') if evb else None
    return {
        'logo': logo['src'].replace(LEGACY_ASSET_PREFIX, ASSET_PREFIX) if logo else '',
        'logoAlt': 'Facilio',
        'announcement': {
            'enabled': evb is not None,
            'title': text(title),
            'text': text(copy).replace(text(title), '', 1).strip() if copy else '',
            'ctaLabel': text(evb.select_one('.evb__cta')) if evb else '',
            'href': clean_path(evb.select_one('.evb__cta')['href']) if evb else '',
        },
        'primaryCta': {'label': text(cta.select_one('.fc-cta__label')) if cta else 'Book a demo',
                       'href': clean_path(cta['href']) if cta else '/request-demo'},
        'secondaryCta': {'label': text(contact) if contact else 'Contact us',
                         'mobileLabel': 'Contact',
                         'href': clean_path(contact['href']) if contact else '/contact'},
        'pricingLink': {'label': text(pricing) if pricing else 'Pricing',
                        'href': clean_path(pricing['href']) if pricing else '/pricing'},
    }


AGENTS = [
    ('Service intake agent', 'Handle requests as they arrive, 24/7. The agent turns calls, emails and messages into prioritised work orders.', '/helpdesk-ai/service-intake'),
    ('Service dispatch agent', 'Matches the right technician to the right job, with the asset history and SLA clock already attached.', '/helpdesk-ai/dispatch'),
    ('Vendor coordination agent', 'Chases quotes, confirmations and completion evidence across every contractor without a manual follow-up.', '/helpdesk-ai/vendor-coordination'),
    ('Invoice processing agent', 'Checks scope, rate and approval against the work order before an invoice reaches accounts payable.', '/finance-ai/invoice-validation'),
    ('Building compliance agent', 'Turns audit findings into scheduled, evidenced work orders, so the next inspection starts from a clean file.', '/compliance-ai/building-compliance'),
    ('Procurement & sourcing agent', 'Raises requisitions, compares suppliers and tracks delivery through to the store room.', '/product/parts-inventory-management-software'),
    ('Reporting agent', 'Builds monthly reports from live data, so portfolio reviews stop waiting on a spreadsheet.', '/reporting-ai'),
    ('Alarm and fault triage agent', 'Turns BMS alarms and faults into prioritised work orders with the asset history attached.', '/product/fault-detection-diagnostics'),
]


MEDIA_TYPES = {'.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.webp': 'image', '.svg': 'image',
               '.gif': 'image', '.avif': 'image', '.mp4': 'video', '.webm': 'video'}


def write_media(assets: Path, out: Path) -> None:
    """media.json: every image and video under public/site-assets, for the replace-a-file picker."""
    items = []
    for file in sorted(assets.rglob('*')):
        kind = MEDIA_TYPES.get(file.suffix.lower())
        if kind and file.is_file() and 'agents' not in file.relative_to(assets).parts[:1]:
            items.append({'url': ASSET_PREFIX + file.relative_to(assets).as_posix(),
                          'size': file.stat().st_size, 'type': kind})
    (out / 'media.json').write_text(json.dumps(items, ensure_ascii=False) + '\n', encoding='utf-8')


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    root = Path(sys.argv[1]).resolve()
    out = Path(sys.argv[2] if len(sys.argv) > 2 else Path(__file__).resolve().parents[1] / 'site')
    (out / 'pages').mkdir(parents=True, exist_ok=True)
    for old in (out / 'pages').glob('*.json'):
        old.unlink()

    files = sorted(root.glob('**/index.html'))
    for file in files:
        page = extract_page(file, root)
        (out / 'pages' / f"{slug_for(page['path'])}.json").write_text(
            json.dumps(page, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

    home = root / 'index.html'
    (out / 'navigation.json').write_text(
        json.dumps(extract_navigation(home), ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    settings = extract_settings(home)
    settings['agents'] = [{'name': n, 'description': d, 'href': h} for n, d, h in AGENTS]
    settings['assistant'] = {
        'enabled': True,
        'launcherLabel': 'Ask Facilio AI',
        'title': 'Facilio AI',
        'subtitle': 'AI assistant',
        'heading': 'What can I help with?',
        'intro': "Ask about Facilio's products, pricing or integrations.",
        'cards': [
            {'title': 'Connected CMMS', 'description': 'Maintenance & work orders', 'href': '/product/cmms-software'},
            {'title': 'Connected Buildings', 'description': 'Energy & sustainability', 'href': '/product/energy-management-software'},
            {'title': 'Connected Refrigeration', 'description': 'Retail cold chain', 'href': '/product/connected-refrigeration'},
            {'title': 'Atom AI Suite', 'description': 'AI agents for facility ops', 'href': '/product/atom-ai-assistants'},
        ],
        'primaryLink': {'label': 'See AI agents in action', 'href': '/product/atom-ai-assistants'},
        'secondaryLink': {'label': 'Request a demo', 'href': '/request-demo'},
        'privacyHref': '/privacy-policy',
        # Answers point at the site's own pages; edit them in Settings > Site content.
        'knowledge': [
            {'keywords': ['price', 'pricing', 'cost', 'plan', 'quote'],
             'answer': 'Facilio prices each plan to your portfolio. The pricing page explains the plans, and the team can put together a quote for your sites.',
             'link': {'label': 'See pricing', 'href': '/pricing'}},
            {'keywords': ['cmms', 'maintenance', 'work order', 'asset', 'inspection', 'vendor', 'inventory'],
             'answer': 'Connected CMMS covers preventive maintenance, work orders, service requests, vendors, field service, assets, inspections, inventory and the mobile app, across every site.',
             'link': {'label': 'Connected CMMS', 'href': '/product/cmms-software'}},
            {'keywords': ['energy', 'building', 'hvac', 'sustainab', 'fault', 'bms'],
             'answer': 'Connected Buildings brings energy benchmarking, cloud-based HVAC optimization, energy analytics and fault detection & diagnostics together.',
             'link': {'label': 'Connected Buildings', 'href': '/product/energy-management-software'}},
            {'keywords': ['refrigerat', 'cold chain', 'leak', 'retail'],
             'answer': 'Connected Refrigeration covers refrigerant compliance, remote multi-site monitoring, automatic leak detection and refrigeration energy optimization.',
             'link': {'label': 'Connected Refrigeration', 'href': '/product/connected-refrigeration'}},
            {'keywords': ['agent', 'atom', ' ai', 'ai ', 'automat', 'invoice', 'dispatch', 'intake', 'compliance'],
             'answer': 'The Atom agentic suite has AI agents for service intake, dispatch, vendor coordination, invoice validation, building compliance and reporting.',
             'link': {'label': 'Explore the AI agents', 'href': '/ai-suite'}},
            {'keywords': ['integrat', 'api', 'mcp', 'connect', 'erp'],
             'answer': 'Facilio connects with the tools you already run. See CMMS integrations, or Facilio MCP to use your own AI assistant on Facilio.',
             'link': {'label': 'CMMS integrations', 'href': '/cmms-integrations'}},
            {'keywords': ['security', 'privacy', 'gdpr', 'data protection'],
             'answer': 'The security page explains how Facilio protects your data.',
             'link': {'label': 'Security', 'href': '/security'}},
            {'keywords': ['demo', 'sales', 'talk', 'contact', 'call'],
             'answer': 'Book a demo and the team will walk you through Facilio for your portfolio.',
             'link': {'label': 'Request a demo', 'href': '/request-demo'}},
            {'keywords': ['career', 'job', 'hiring', 'work at'],
             'answer': 'Open roles are listed on the careers page.',
             'link': {'label': 'Careers', 'href': '/careers'}},
        ],
        'fallback': "I can point you to Facilio's products, pricing, integrations and AI agents. Ask about one of those, or book a demo to talk to the team.",
    }
    settings['analytics'] = {'gtmId': 'GTM-P33X4R9', 'hosts': ['facilio.com', 'www.facilio.com']}
    settings['media'] = {}
    redirects_file = root.parent / 'redirects.json'
    settings['redirects'] = json.loads(redirects_file.read_text(encoding='utf-8')) if redirects_file.exists() else {}
    write_media(PUBLIC / 'site-assets', out)
    (out / 'settings.json').write_text(json.dumps(settings, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f'{len(files)} pages -> {out}')


if __name__ == '__main__':
    main()
