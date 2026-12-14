import { Routes } from '@angular/router';

export const SITE_V3_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./site-v3-shell.component').then(m => m.SiteV3ShellComponent),
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./site-v3-home.component').then(m => m.SiteV3HomeComponent), title: 'Facilio — building operations platform' },
      { path: 'platform', loadComponent: () => import('./site-v3-platform.component').then(m => m.SiteV3PlatformComponent), title: 'Platform · Facilio' },
      { path: 'platform-overview', loadComponent: () => import('./site-v3-platform.component').then(m => m.SiteV3PlatformComponent), title: 'Platform · Facilio' },
      { path: 'demos', loadComponent: () => import('./site-v3-demos.component').then(m => m.SiteV3DemosComponent), title: 'Demos · Facilio' },
      { path: 'video-library', loadComponent: () => import('./site-v3-demos.component').then(m => m.SiteV3DemosComponent), title: 'Demos · Facilio' },
      { path: 'solutions', loadComponent: () => import('./site-v3-solutions.component').then(m => m.SiteV3SolutionsComponent), title: 'Solutions · Facilio' },
      { path: 'pricing', loadComponent: () => import('./site-v3-pricing.component').then(m => m.SiteV3PricingComponent), title: 'Pricing · Facilio' },
      { path: 'customers', loadComponent: () => import('./site-v3-customers.component').then(m => m.SiteV3CustomersComponent), title: 'Customers · Facilio' },
      { path: 'company', loadComponent: () => import('./site-v3-company.component').then(m => m.SiteV3CompanyComponent), title: 'Company · Facilio' },
      { path: 'about', loadComponent: () => import('./site-v3-company.component').then(m => m.SiteV3CompanyComponent), title: 'Company · Facilio' },
      { path: 'contact', loadComponent: () => import('./site-v3-contact.component').then(m => m.SiteV3ContactComponent), title: 'Contact · Facilio' },
      { path: 'request-demo', loadComponent: () => import('./site-v3-contact.component').then(m => m.SiteV3ContactComponent), title: 'Book a demo · Facilio' },
      { path: 'integrations', loadComponent: () => import('./site-v3-integrations.component').then(m => m.SiteV3IntegrationsComponent), title: 'Integrations · Facilio' },
      { path: 'security', loadComponent: () => import('./site-v3-security.component').then(m => m.SiteV3SecurityComponent), title: 'Security · Facilio' },
      { path: 'roi', loadComponent: () => import('./site-v3-roi.component').then(m => m.SiteV3RoiComponent), title: 'ROI calculator · Facilio' },
      { path: 'careers', loadComponent: () => import('./site-v3-careers.component').then(m => m.SiteV3CareersComponent), title: 'Careers · Facilio' },
      { path: 'partners', loadComponent: () => import('./site-v3-partner.component').then(m => m.SiteV3PartnerComponent), title: 'Partners · Facilio' },
      { path: 'resources', loadComponent: () => import('./site-v3-resources.component').then(m => m.SiteV3ResourcesComponent), title: 'Resources · Facilio' }
    ]
  }
];
