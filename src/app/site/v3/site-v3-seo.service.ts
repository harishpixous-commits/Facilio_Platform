import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

interface PageMeta {
  title: string;
  description: string;
  keywords?: string;
}

const META: Record<string, PageMeta> = {
  '/': {
    title: 'Facilio — building operations platform',
    description:
      'One console for assets, maintenance, tenants, leases and money across every building you run. Six roles, an audit trail, and AI agents that do the paperwork.',
    keywords: 'facilities management, CMMS, building operations, work orders, tenant billing'
  },
  '/platform': {
    title: 'Platform · Facilio',
    description:
      'Assets, maintenance, inspections, tenants, leasing, billing, inventory, vendors and workplace — one record per building, on a phone or a desktop.',
    keywords: 'facilities platform, asset management, work order software, inspection app'
  },
  '/solutions': {
    title: 'Solutions · Facilio',
    description:
      'How Facilio fits offices, retail, industrial sites, managed offices and residential communities — one system per portfolio.',
    keywords: 'facilities solutions, office, retail, industrial, residential'
  },
  '/pricing': {
    title: 'Pricing · Facilio',
    description:
      'Quoted per building or portfolio. Unlimited users, no per-seat fee, the tenant portal included. Setup, data loading and training in the first year.',
    keywords: 'facilities software pricing, CMMS pricing, building management cost'
  },
  '/customers': {
    title: 'Customers · Facilio',
    description:
      'Buildings that stopped running on spreadsheets: campuses, retail portfolios, warehouses, managed offices and residential communities.',
    keywords: 'Facilio customers, case studies, facilities case study'
  },
  '/company': {
    title: 'Company · Facilio',
    description:
      'Facilio builds the operating system for buildings. Assets, maintenance, tenants, leases and money in one console.',
    keywords: 'about Facilio, building operations company'
  },
  '/contact': {
    title: 'Contact · Facilio',
    description:
      'Talk to the Facilio team. Book a demo with your own building loaded into the console.',
    keywords: 'contact Facilio, book demo'
  },
  '/request-demo': {
    title: 'Book a demo · Facilio',
    description:
      'Bring one building. We load it, and your team walks through a full month of operations.',
    keywords: 'Facilio demo, book a demo'
  },
  '/integrations': {
    title: 'Integrations · Facilio',
    description: 'BMS, finance, identity, documents, notifications and maps. Facilio reads and writes with the systems you already run.',
    keywords: 'Facilio integrations, BMS, ERP, SSO'
  },
  '/security': {
    title: 'Security · Facilio',
    description: 'Six roles enforced in the API, audit trail, multi-organisation isolation, encryption and data export. Your buildings data stays yours.',
    keywords: 'Facilio security, compliance, SOC2, GDPR'
  },
  '/roi': {
    title: 'ROI calculator · Facilio',
    description: 'Estimate what a spreadsheet costs you: technician time, admin time and reactive work.',
    keywords: 'facilities ROI, maintenance savings'
  },
  '/careers': {
    title: 'Careers · Facilio',
    description: 'Build the software that keeps buildings running. Engineering, design, customer success and sales roles.',
    keywords: 'Facilio careers, jobs'
  },
  '/partners': {
    title: 'Partners · Facilio',
    description: 'Reseller, implementation and technology partner programs for your market.',
    keywords: 'Facilio partner, reseller'
  },
  '/resources': {
    title: 'Resources · Facilio',
    description: 'Short notes from buildings that run on one system.',
    keywords: 'facilities articles, building operations blog'
  }
};

const DEFAULT_META: PageMeta = {
  title: 'Facilio',
  description: 'The operating system for buildings.'
};

@Injectable({ providedIn: 'root' })
export class SiteV3SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  constructor() {
    this.apply(this.router.url);
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      this.apply((e as NavigationEnd).urlAfterRedirects || (e as NavigationEnd).url);
    });
  }

  private apply(rawUrl: string): void {
    const path = (rawUrl.split('?')[0].split('#')[0] || '/').toLowerCase().replace(/\/$/, '') || '/';
    const m = META[path] ?? DEFAULT_META;
    this.title.setTitle(m.title);
    this.upsert('description', m.description);
    if (m.keywords) this.upsert('keywords', m.keywords);
    this.upsertProperty('og:title', m.title);
    this.upsertProperty('og:description', m.description);
    this.upsertProperty('og:type', 'website');
    this.upsert('twitter:title', m.title);
    this.upsert('twitter:description', m.description);
    this.upsert('twitter:card', 'summary_large_image');
    // canonical
    const origin = window.location.origin;
    const canonical = origin + (path === '/' ? '/' : path);
    let link = this.document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', canonical);
  }

  private upsert(name: string, content: string): void {
    if (this.meta.getTag(`name="${name}"`)) {
      this.meta.updateTag({ name, content });
    } else {
      this.meta.addTag({ name, content });
    }
  }

  private upsertProperty(property: string, content: string): void {
    if (this.meta.getTag(`property="${property}"`)) {
      this.meta.updateTag({ property, content });
    } else {
      this.meta.addTag({ property, content });
    }
  }
}
