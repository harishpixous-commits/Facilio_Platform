/** Shapes of the public website API (/api/v1/site, camelCase). Mirrors Facilio.Model/Dtos/SiteDtos.cs. */

export interface SiteMetaTag {
  name?: string;
  property?: string;
  content: string;
}

export interface SiteLinkTag {
  rel: string;
  href: string;
  hreflang?: string;
  type?: string;
  sizes?: string;
}

export type SiteTemplate = 'standard' | 'landing' | 'article';

export interface SitePage {
  path: string;
  title: string;
  description: string;
  template: SiteTemplate;
  showAnnouncement: boolean;
  showHeader: boolean;
  layoutClass: string;
  layoutAttrs: Record<string, string>;
  canonical: string;
  meta: SiteMetaTag[];
  links: SiteLinkTag[];
  styles: string[];
  inlineCss: string;
  jsonLd: string[];
  bodyHtml: string;
  updatedAt?: string;
}

export interface SiteLink {
  label: string;
  href: string;
}

export interface SiteAnnouncement {
  enabled: boolean;
  title: string;
  text: string;
  ctaLabel: string;
  href: string;
}

export interface SiteAgent {
  name: string;
  description: string;
  href: string;
}

export interface SiteAssistantAnswer {
  keywords: string[];
  answer: string;
  link?: SiteLink;
}

export interface SiteAssistantSettings {
  enabled: boolean;
  launcherLabel: string;
  title: string;
  subtitle: string;
  heading: string;
  intro: string;
  cards: { title: string; description: string; href: string }[];
  primaryLink?: SiteLink;
  secondaryLink?: SiteLink;
  privacyHref: string;
  knowledge: SiteAssistantAnswer[];
  fallback: string;
}

export interface SiteSettings {
  logo: string;
  logoAlt: string;
  announcement: SiteAnnouncement;
  primaryCta: SiteLink;
  secondaryCta: SiteLink & { mobileLabel: string };
  pricingLink: SiteLink;
  agents: SiteAgent[];
  assistant: SiteAssistantSettings;
  analytics: { gtmId: string; hosts: string[] };
  media: Record<string, string>;
  /** Old addresses → current page (the live site's redirects). */
  redirects?: Record<string, string>;
}

export interface SiteNavPage {
  name: string;
  href: string;
}

export interface SiteNavLink {
  name: string;
  description: string;
  href: string;
  icon: string;
  tile?: string;
  badge?: string;
  badgeKind?: string;
  iconSize?: number;
  pages?: SiteNavPage[];
}

export interface SiteNavSection {
  label: string;
  icon: string;
  badge?: string;
  badgeKind?: string;
  links: SiteNavLink[];
  agents?: SiteNavLink[];
  more?: { label: string; srLabel: string; href: string };
}

export interface SiteNavGroup {
  overline: string;
  ruled: boolean;
  sections: SiteNavSection[];
}

export interface SiteNavItem {
  label: string;
  href?: string;
  links?: SiteNavLink[];
  groups?: SiteNavGroup[];
}

export interface SiteConfig {
  settings: SiteSettings;
  navigation: SiteNavItem[];
}

export interface SiteSubmission {
  kind: string;
  formId: string;
  pagePath: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  email: string;
  phone?: string;
  company?: string;
  source?: string;
  message?: string;
  fields?: Record<string, string>;
  website?: string;
}

export interface SiteSubmissionResult {
  id: string;
  message: string;
}

export interface SiteAssistantReply {
  answer: string;
  link?: SiteLink;
}

// ── Console (Settings > Site content) ────────────────────────────────────

export type SitePageStatus = 'published' | 'draft' | 'archived';

export interface SitePageSummary {
  id: string;
  path: string;
  title: string;
  template: SiteTemplate;
  status: SitePageStatus;
  version: number;
  edited: boolean;
  updatedAt: string;
}

export interface SitePageAdmin {
  id: string;
  status: SitePageStatus;
  version: number;
  edited: boolean;
  hasSeed: boolean;
  page: SitePage;
}

export interface SitePageUpdate {
  expectedVersion: number;
  title?: string;
  description?: string;
  status?: SitePageStatus;
  showAnnouncement?: boolean;
  showHeader?: boolean;
  bodyHtml?: string;
}

export interface SiteMediaItem {
  url: string;
  size: number;
  type: 'image' | 'video';
}

export type SiteSubmissionStatus = 'new' | 'contacted' | 'closed' | 'spam';

export interface SiteSubmissionRow {
  id: string;
  kind: string;
  formId: string;
  pagePath: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  source: string;
  message: string;
  fieldsJson?: string;
  demoRequestId?: string;
  status: SiteSubmissionStatus;
  createdAt: string;
}

export interface SiteSubmissionPage {
  items: SiteSubmissionRow[];
  total: number;
  page: number;
  pageSize: number;
}
