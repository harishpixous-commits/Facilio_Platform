import { Routes } from '@angular/router';
import { MainLayoutComponent } from './shared/layouts/main-layout/main-layout.component';
import { AuthLayoutComponent } from './shared/layouts/auth-layout/auth-layout.component';
import { MirrorRedirectComponent } from './features/marketing/mirror-redirect.component';

/// Console paths that existed before the marketing site took the root; they keep
/// working so old links and bookmarks still land on the right screen.
const LEGACY_CONSOLE_PATHS = [
  'business-hub',
  'buildings',
  'buildings/:id',
  'spaces',
  'spaces/allocate',
  'parking',
  'parking/allocate',
  'lead-upload',
  'companies',
  'companies/:id',
  'assets',
  'assets/create',
  'maintenance',
  'maintenance/create',
  'maintenance/:id',
  'quotations',
  'quotations/create',
  'billing',
  'billing/create',
  'payments',
  'reports',
  'notifications',
  'settings',
  'settings/:section'
];

export const routes: Routes = [
  // ---- Public site: the mirrored facilio.com pages (served from public/mirror) ----
  { path: '', pathMatch: 'full', data: { target: '' }, component: MirrorRedirectComponent },
  { path: 'pricing', pathMatch: 'full', data: { target: 'pricing' }, component: MirrorRedirectComponent },
  { path: 'request-demo', pathMatch: 'full', data: { target: 'request-demo' }, component: MirrorRedirectComponent },
  { path: 'about', pathMatch: 'full', data: { target: 'about' }, component: MirrorRedirectComponent },
  { path: 'security', pathMatch: 'full', data: { target: 'security' }, component: MirrorRedirectComponent },
  { path: 'contact', pathMatch: 'full', data: { target: 'contact' }, component: MirrorRedirectComponent },
  { path: 'customers', pathMatch: 'full', data: { target: 'case-study' }, component: MirrorRedirectComponent },
  { path: 'resources', pathMatch: 'full', data: { target: 'resources' }, component: MirrorRedirectComponent },
  { path: 'company', pathMatch: 'full', data: { target: 'about' }, component: MirrorRedirectComponent },
  { path: 'demos', pathMatch: 'full', data: { target: 'request-demo' }, component: MirrorRedirectComponent },
  { path: 'platform', pathMatch: 'full', data: { target: 'platform-overview' }, component: MirrorRedirectComponent },
  { path: 'platform/:slug', data: { mirrorRoot: 'product', fallback: 'platform-overview' }, component: MirrorRedirectComponent },
  { path: 'product/:slug', data: { mirrorRoot: 'product', fallback: 'platform-overview' }, component: MirrorRedirectComponent },
  { path: 'industry/:slug', data: { mirrorRoot: 'industry', fallback: 'platform-overview' }, component: MirrorRedirectComponent },

  // ---- Demo access and products (worked examples with the admin panel) ----
  { path: 'demo/access', data: { access: true }, loadComponent: () => import('./features/demo/demo-portal.component').then(m => m.DemoPortalComponent) },
  { path: 'demo', loadComponent: () => import('./features/demo/demo-portal.component').then(m => m.DemoPortalComponent) },
  { path: 'products', loadComponent: () => import('./features/products/products.component').then(m => m.ProductsComponent) },

  // ---- Auth routes (no sidebar/topbar) ----
  {
    path: 'login',
    component: AuthLayoutComponent,
    children: [{ path: '', loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent) }]
  },
  {
    path: 'forgot',
    component: AuthLayoutComponent,
    children: [{ path: '', loadComponent: () => import('./features/auth/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent) }]
  },
  {
    path: 'reset/:token',
    component: AuthLayoutComponent,
    children: [{ path: '', loadComponent: () => import('./features/auth/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent) }]
  },
  {
    path: 'invite/:token',
    component: AuthLayoutComponent,
    children: [{ path: '', loadComponent: () => import('./features/auth/accept-invite/accept-invite.component').then(m => m.AcceptInviteComponent) }]
  },
  {
    path: 'onboarding',
    component: AuthLayoutComponent,
    children: [{ path: '', loadComponent: () => import('./features/auth/onboarding/onboarding.component').then(m => m.OnboardingComponent) }]
  },

  // ---- Console (with sidebar/topbar shell) ----
  {
    path: 'app',
    component: MainLayoutComponent,
    children: [
      // Overview
      { path: '', loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'business-hub', loadComponent: () => import('./features/business-hub/business-hub.component').then(m => m.BusinessHubComponent) },

      // Allocation
      { path: 'buildings', loadComponent: () => import('./features/buildings/buildings.component').then(m => m.BuildingsComponent) },
      { path: 'buildings/:id', loadComponent: () => import('./features/buildings/buildings.component').then(m => m.BuildingsComponent) },
      { path: 'spaces', loadComponent: () => import('./features/spaces/spaces.component').then(m => m.SpacesComponent) },
      { path: 'spaces/allocate', loadComponent: () => import('./features/spaces/allocate/allocate.component').then(m => m.AllocateComponent) },
      { path: 'parking', loadComponent: () => import('./features/parking/parking.component').then(m => m.ParkingComponent) },
      { path: 'parking/allocate', loadComponent: () => import('./features/parking/allocate/parking-allocate.component').then(m => m.ParkingAllocateComponent) },
      { path: 'lead-upload', loadComponent: () => import('./features/lead-upload/lead-upload.component').then(m => m.LeadUploadComponent) },

      // Tenants
      { path: 'companies', loadComponent: () => import('./features/companies/companies.component').then(m => m.CompaniesComponent) },
      { path: 'companies/:id', loadComponent: () => import('./features/companies/company-detail/company-detail.component').then(m => m.CompanyDetailComponent) },

      // Management
      { path: 'assets', loadComponent: () => import('./features/assets/assets.component').then(m => m.AssetsComponent) },
      { path: 'assets/create', loadComponent: () => import('./features/assets/asset-create/asset-create.component').then(m => m.AssetCreateComponent) },
      { path: 'maintenance', loadComponent: () => import('./features/maintenance/maintenance.component').then(m => m.MaintenanceComponent) },
      { path: 'maintenance/create', loadComponent: () => import('./features/maintenance/maintenance-create/maintenance-create.component').then(m => m.MaintenanceCreateComponent) },
      { path: 'maintenance/:id', loadComponent: () => import('./features/maintenance/maintenance-detail/maintenance-detail.component').then(m => m.MaintenanceDetailComponent) },

      // Finance
      { path: 'quotations', loadComponent: () => import('./features/quotations/quotations.component').then(m => m.QuotationsComponent) },
      { path: 'quotations/create', loadComponent: () => import('./features/quotations/quotation-create/quotation-create.component').then(m => m.QuotationCreateComponent) },
      { path: 'billing', loadComponent: () => import('./features/billing/billing.component').then(m => m.BillingComponent) },
      { path: 'billing/create', loadComponent: () => import('./features/billing/bill-create/bill-create.component').then(m => m.BillCreateComponent) },
      { path: 'payments', loadComponent: () => import('./features/payments/payments.component').then(m => m.PaymentsComponent) },

      // Insights
      { path: 'reports', loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent) },

      // System
      { path: 'notifications', loadComponent: () => import('./features/notifications/notifications.component').then(m => m.NotificationsComponent) },
      {
        path: 'settings',
        children: [
          { path: '', loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent) },
          { path: 'building', loadComponent: () => import('./features/settings/building-profile/building-profile.component').then(m => m.BuildingProfileComponent) },
          { path: 'users', loadComponent: () => import('./features/settings/users/users.component').then(m => m.UsersComponent) },
          { path: 'roles', loadComponent: () => import('./features/settings/roles/roles.component').then(m => m.RolesComponent) },
          { path: 'approval', loadComponent: () => import('./features/settings/approval/approval.component').then(m => m.ApprovalComponent) },
          { path: 'channels', loadComponent: () => import('./features/settings/channels/channels.component').then(m => m.ChannelsComponent) },
          { path: 'spaces', loadComponent: () => import('./features/settings/spaces-config/spaces-config.component').then(m => m.SpacesConfigComponent) },
          { path: 'billing', loadComponent: () => import('./features/settings/billing-config/billing-config.component').then(m => m.BillingConfigComponent) },
          { path: 'ai-agent', loadComponent: () => import('./features/settings/ai-agent/ai-agent.component').then(m => m.AiAgentComponent) },
          { path: 'site-content', loadComponent: () => import('./features/settings/site-content/site-content.component').then(m => m.SiteContentComponent) },
          { path: 'audit', loadComponent: () => import('./features/settings/audit/audit.component').then(m => m.AuditComponent) },
          { path: 'archive', loadComponent: () => import('./features/settings/archive/archive.component').then(m => m.ArchiveComponent) },
          { path: 'contact-upload', loadComponent: () => import('./features/settings/contact-upload/contact-upload.component').then(m => m.ContactUploadComponent) },
          { path: 'demo-sales', loadComponent: () => import('./features/settings/demo-sales/demo-sales.component').then(m => m.DemoSalesComponent) },
        ]
      },

      // Catch-all inside the console
      { path: '**', redirectTo: '' }
    ]
  },

  // ---- Legacy console links ----
  ...LEGACY_CONSOLE_PATHS.map(path => ({
    path,
    pathMatch: 'full' as const,
    redirectTo: `app/${path}`
  })),

  { path: '**', redirectTo: '' }
];
