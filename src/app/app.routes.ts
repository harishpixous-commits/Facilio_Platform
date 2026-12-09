import { Routes, UrlMatchResult, UrlSegment } from '@angular/router';
import { SitePageComponent } from './site/page/site-page.component';
import { SITE_V3_ROUTES } from './site/v3/site-v3.routes';

/// /platform/<short> links from older pages and campaigns.
const PLATFORM_SLUGS: Record<string, string> = {
  cmms: 'cmms-software',
  buildings: 'energy-management-software',
  refrigeration: 'connected-refrigeration',
  atom: 'atom-ai-assistants'
};

/// First path segments that belong to the console, sign-in and demo; everything else is the website.
/// Keep in step with console.routes.ts (including LEGACY_CONSOLE_PATHS) and SitePaths.AppPrefixes in the API.
const CONSOLE_ROOTS = new Set([
  'app', 'login', 'forgot', 'reset', 'invite', 'onboarding', 'demo', 'products',
  'business-hub', 'buildings', 'spaces', 'parking', 'lead-upload', 'companies', 'assets',
  'vendors', 'maintenance', 'inspections', 'service-requests', 'quotations', 'billing', 'payments', 'reports', 'notifications', 'settings'
]);

/** Matches console addresses without consuming them, so the child routes below see the full URL. */
function consoleMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  return segments.length && CONSOLE_ROOTS.has(segments[0].path) ? { consumed: [] } : null;
}

export const routes: Routes = [
  // ---- Public website, new design (v3). These marketing paths use the new pages; every other
  // website address still comes from the Site content CMS at the end of this list. ----
  ...SITE_V3_ROUTES,

  // ---- Public website: short links. Every other website page is the CMS route at the end. ----
  { path: 'platform', pathMatch: 'full', redirectTo: 'platform-overview' },
  { path: 'platform/:slug', redirectTo: ({ params }) => `/product/${PLATFORM_SLUGS[params['slug']] ?? params['slug']}` },
  { path: 'customers', pathMatch: 'full', redirectTo: 'case-study' },
  { path: 'company', pathMatch: 'full', redirectTo: 'about' },
  { path: 'demos', pathMatch: 'full', redirectTo: 'request-demo' },

  // ---- QR label scans: a public page outside the console chunk (no PrimeNG, no sign-in needed) ----
  { path: 'q/:token', loadComponent: () => import('./features/assets/public-scan.component').then(m => m.PublicScanComponent) },
  // ---- Tenant service portal: a building shares this link; no sign-in needed ----
  { path: 'visit/:token', loadComponent: () => import('./features/workplace/visit-pass.component').then(m => m.VisitPassComponent) },
  { path: 'portal/:token', loadComponent: () => import('./features/service-portal/public-portal.component').then(m => m.PublicPortalComponent) },

  // ---- Console, sign-in and demo: a lazy chunk (PrimeNG and the console layouts live there) ----
  { matcher: consoleMatcher, loadChildren: () => import('./console.routes').then(m => m.CONSOLE_ROUTES) },

  // ---- Public website (facilio.com pages from the Site content CMS; 404 when a path has no page) ----
  { path: '**', component: SitePageComponent }
];
