# Public website — Angular + .NET + MySQL

The public website (facilio.com pages: home, products, AI agents, industries,
pricing, case studies, blog, Knowledge Hub, legal…) runs on the same stack as
the console:

| Layer | What it does |
|---|---|
| **Angular** (`src/app/site`) | Renders every website address, the header, announcement bar and the *Ask Facilio AI* assistant, and runs page behaviour (menus, FAQs, carousels, AI-agent animations, forms) |
| **.NET** (`SiteController`, `SiteContentService`) | Serves pages, settings and menus from MySQL; takes form submissions and assistant questions; writes each page's tags and content into `index.html` for search engines |
| **MySQL** (`V014__site_cms.sql`) | `site_pages`, `site_settings`, `site_submissions` |

It replaces `public/mirror` (85 static HTML files) and the `mirror.js` /
`mirror-cms.js` / `mirror-agents.js` scripts, whose edits lived only in one
browser's `localStorage`.

## Request flow

```
Browser ──GET /pricing──▶ .NET (SpaHosting fallback)
                           ├─ SiteContentService.PublishedPageAsync("/pricing")  ← MySQL site_pages (cached 60 s)
                           └─ index.html + <title>, meta, canonical, page CSS, body, JSON state
Angular boots ──▶ SiteApiService reads the JSON state (no second request)
              ──▶ SitePageComponent renders header + body, SiteHeadService adopts the tags
Click a link  ──▶ router navigation ──▶ GET /api/v1/site/pages?path=/product/cmms-software
Send a form   ──▶ POST /api/v1/site/submissions ──▶ site_submissions (+ demo_requests for demo/pricing)
```

## Angular (`src/app/site`)

| File | Role |
|---|---|
| `page/site-page.component.ts` | The `**` route: loads the page, swaps stylesheets without a flash, renders the body inside its layout wrapper, routes same-site links through the router, 404 and error states |
| `header/site-header.component.ts`, `site-mega-menu.component.ts` | Header, Platform / Resources / Company menus, mobile menu, built from `navigation` |
| `announcement/site-announcement.component.ts` | The bar above the header |
| `assistant/site-assistant.component.ts` | *Ask Facilio AI* (POST `/site/assistant`) |
| `behaviors/site-interactions.ts` | FAQ and footer accordions, results rail, scroll reveals, muted autoplay videos, Atom suite explorer, product cards, hero |
| `behaviors/agent-animations.service.ts` | Loads the home page's AI-agent animations (compiled modules in `public/site-assets/agents`) with a small webpack runtime |
| `behaviors/site-forms.ts` | Sends every website form to the API with validation, a honeypot and an in-place success message |
| `behaviors/article-interactions.ts` | Blog and Knowledge Hub: contents list, blog filters and search, footer accordion |
| `data/site-api.service.ts` | Public API calls and the first-load state from `index.html` |
| `data/site-head.service.ts` | Title, meta, canonical, alternate links, JSON-LD and page stylesheets |
| `data/site-admin.service.ts` | Console calls for Settings › Site content |

Header, mega menu and announcement styles were the facilio.com Vue components'
scoped CSS; they are now the Angular components' (emulated-encapsulation)
styles. Page bodies keep their `data-v-*` attributes and use
`public/site-assets/site.css`; blog and Knowledge Hub pages also load
`site-article.css`. While a website page is on screen `<html>` has
`.site-mode`, which keeps the console's element styles (`styles.scss`) out of
the way. PrimeNG is only set up for console routes (`provideConsolePrimeNG`),
so the website never loads it.

Short links: `/platform` → `/platform-overview`, `/platform/cmms` →
`/product/cmms-software` (also `buildings`, `refrigeration`, `atom`),
`/customers` → `/case-study`, `/company` → `/about`, `/demos` → `/request-demo`.

## API (`/api/v1/site`, camelCase JSON)

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/site/config` | anonymous | Settings (logo, announcement, buttons, agents, assistant, analytics, replaced media) and header menus |
| GET | `/site/pages?path=/pricing` | anonymous | A published page, 404 otherwise |
| POST | `/site/submissions` | anonymous, 8/min per IP | A website form |
| POST | `/site/assistant` | anonymous, 30/min per IP | An assistant answer |
| GET | `/site/admin/pages`, `/site/admin/pages/{id}` | `settings_site.view` | Page list, one page for editing |
| PUT | `/site/admin/pages/{id}` | `settings_site.edit` | Title, description, status, header/announcement switches, body HTML (`expectedVersion` guards against overwriting someone else's save) |
| POST | `/site/admin/pages/{id}/restore` | `settings_site.edit` | Back to the seed copy |
| GET | `/site/admin/config`, `/site/admin/media` | `settings_site.view` | Settings, menus, the media list |
| PUT | `/site/admin/settings`, `/site/admin/navigation` | `settings_site.edit` | Save settings or menus |
| GET | `/site/admin/submissions` | `settings_site.view` | Forms, filter by kind / status / search |
| POST | `/site/admin/submissions/{id}/status` | `settings_site.edit` | new, contacted, closed, spam |
| GET | `/site/admin/submissions/export` | `settings_site.export` | CSV |
| GET | `/sitemap.xml`, `/robots.txt` | anonymous | From the published pages |

`settings_site.*` is granted to Owner and Admin by V014.

Without `Database:ConnectionString`, or while MySQL is down, the public reads
fall back to the seed files so the website stays up; editing and forms answer
`503 database_unavailable`.

## Data

* **Seed** — `backend/database/site/`: `pages/*.json` (one per page),
  `navigation.json`, `settings.json`, `media.json`. Made by
  `backend/database/tools/extract_site.py <export-dir>` from a server-rendered
  facilio.com export (it rewrites `/mirror/x/index.html` links to `/x` and
  `/mirror-assets/` to `/site-assets/`).
* **SiteSeeder** runs after migrations: adds new seed pages, and refreshes a
  page from its seed file only while nobody has edited it in the console
  (`updated_by` is null). `Site:ReseedFromFiles=true` overwrites everything.
* **Bodies are sanitised** on save and seed (no `<script>`, no `on*=`
  handlers, no `javascript:` URLs) and again in the browser.
* **Replaced media** (`settings.media`, original path → new URL) is applied
  to every page body when it is served.

## Running

```bash
npm start                                   # Angular on :4200, /api proxied to :5143
dotnet run --project backend/src/Facilio.API --urls http://127.0.0.1:5143

npm run build:api                           # Angular build → backend/src/Facilio.API/wwwroot
dotnet publish backend/src/Facilio.API -c Release   # one IIS site: website + console + API
```

In Development the API serves the Angular build straight from
`dist/facilio/browser` (`Spa:RootPath`). Production reads `wwwroot`, and
`appsettings.Production.json` points migrations and the site seed at the
published `database/` folder.

Set `Site:PublicOrigin` (default `https://facilio.com`) for sitemap links.
Google Tag Manager loads only on the hosts in Settings › Site content ›
Analytics, so local and staging visits stay out of the container.

## Known gaps

* 85 pages are in the seed. Links to facilio.com pages that were never
  exported (for example `/solutions/*`, `/templates/<item>`, older blog posts)
  show the website's 404 page until those pages are added.
* The blog and Knowledge Hub list only the posts in the export: their
  *Load more* buttons and Knowledge Hub search depended on the Ghost Content
  API and are hidden.
