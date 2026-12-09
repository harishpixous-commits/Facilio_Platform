import { Routes } from '@angular/router';
import { SiteV3CompanyComponent } from './site-v3-company.component';
import { SiteV3ContactComponent } from './site-v3-contact.component';
import { SiteV3CustomersComponent } from './site-v3-customers.component';
import { SiteV3HomeComponent } from './site-v3-home.component';
import { SiteV3PlatformComponent } from './site-v3-platform.component';
import { SiteV3PricingComponent } from './site-v3-pricing.component';
import { SiteV3ShellComponent } from './site-v3-shell.component';
import { SiteV3SolutionsComponent } from './site-v3-solutions.component';

/**
 * The new public website (v3). Mounted before the CMS catch-all, so these
 * paths use the new design; every other website address still comes from the
 * Site content CMS.
 */
export const SITE_V3_ROUTES: Routes = [
  {
    path: '',
    component: SiteV3ShellComponent,
    children: [
      { path: '', pathMatch: 'full', component: SiteV3HomeComponent, title: 'Facilio — building operations platform' },
      { path: 'platform', component: SiteV3PlatformComponent, title: 'Platform · Facilio' },
      { path: 'solutions', component: SiteV3SolutionsComponent, title: 'Solutions · Facilio' },
      { path: 'pricing', component: SiteV3PricingComponent, title: 'Pricing · Facilio' },
      { path: 'customers', component: SiteV3CustomersComponent, title: 'Customers · Facilio' },
      { path: 'company', component: SiteV3CompanyComponent, title: 'Company · Facilio' },
      { path: 'about', component: SiteV3CompanyComponent, title: 'Company · Facilio' },
      { path: 'contact', component: SiteV3ContactComponent, title: 'Contact · Facilio' },
      { path: 'request-demo', component: SiteV3ContactComponent, title: 'Book a demo · Facilio' }
    ]
  }
];
