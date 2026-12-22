import { Routes } from '@angular/router';
import { provideConsolePrimeNG } from './core/primeng.providers';
import { AuthLayoutComponent } from './shared/layouts/auth-layout/auth-layout.component';
import { MainLayoutComponent } from './shared/layouts/main-layout/main-layout.component';
import { permissionGuard, sessionGuard } from './core/auth/session.service';

/// Console paths that existed before the website took the root; they keep
/// working so old links and bookmarks still land on the right screen.
export const LEGACY_CONSOLE_PATHS = [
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
  'maintenance/reports',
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

/**
 * The console, sign-in and demo screens. Loaded on demand (app.routes.ts), so
 * website visitors never download the console, its layouts or PrimeNG.
 */
export const CONSOLE_ROUTES: Routes = [
  {
    path: '',
    providers: [provideConsolePrimeNG()],
    children: [
      // ---- Demo access and products (worked examples with the admin panel) ----
      { path: 'demo/access', data: { access: true }, loadComponent: () => import('./features/demo/demo-portal.component').then(m => m.DemoPortalComponent) },
      { path: 'demo', loadComponent: () => import('./features/demo/demo-portal.component').then(m => m.DemoPortalComponent) },
      { path: 'products', loadComponent: () => import('./features/products/products.component').then(m => m.ProductsComponent) },

      // ---- Auth routes (no sidebar/topbar) ----
      {
        path: 'login',
        component: AuthLayoutComponent,
        children: [{ path: '', data: { permission: 'dashboard.view' }, loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent) }]
      },
      {
        path: 'forgot',
        component: AuthLayoutComponent,
        children: [{ path: '', data: { permission: 'dashboard.view' }, loadComponent: () => import('./features/auth/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent) }]
      },
      {
        path: 'reset/:token',
        component: AuthLayoutComponent,
        children: [{ path: '', data: { permission: 'dashboard.view' }, loadComponent: () => import('./features/auth/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent) }]
      },
      {
        path: 'invite/:token',
        component: AuthLayoutComponent,
        children: [{ path: '', data: { permission: 'dashboard.view' }, loadComponent: () => import('./features/auth/accept-invite/accept-invite.component').then(m => m.AcceptInviteComponent) }]
      },
      {
        path: 'onboarding',
        component: AuthLayoutComponent,
        children: [{ path: '', data: { permission: 'dashboard.view' }, loadComponent: () => import('./features/auth/onboarding/onboarding.component').then(m => m.OnboardingComponent) }]
      },

      // ---- Console (with sidebar/topbar shell) ----
      {
        path: 'app',
        component: MainLayoutComponent,
        canActivate: [sessionGuard],
        canActivateChild: [permissionGuard],
        children: [
          { path: 'no-access', loadComponent: () => import('./features/auth/no-access/no-access.component').then(m => m.NoAccessComponent) },
          // Overview
          { path: '', data: { permission: 'dashboard.view' }, loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent) },
          { path: 'business-hub', data: { permission: ['leads.view', 'reports.view'] }, loadComponent: () => import('./features/business-hub/business-hub.component').then(m => m.BusinessHubComponent) },

          // Allocation
          { path: 'buildings', data: { permission: 'buildings.view' }, loadComponent: () => import('./features/buildings/buildings.component').then(m => m.BuildingsComponent) },
          { path: 'buildings/:id', data: { permission: 'buildings.view' }, loadComponent: () => import('./features/buildings/buildings.component').then(m => m.BuildingsComponent) },
          { path: 'spaces', data: { permission: 'spaces.view' }, loadComponent: () => import('./features/spaces/spaces.component').then(m => m.SpacesComponent) },
          { path: 'spaces/allocate', data: { permission: 'allocations.create' }, loadComponent: () => import('./features/spaces/allocate/allocate.component').then(m => m.AllocateComponent) },
          { path: 'parking', data: { permission: 'parking.view' }, loadComponent: () => import('./features/parking/parking.component').then(m => m.ParkingComponent) },
          { path: 'parking/allocate', data: { permission: 'allocations.create' }, loadComponent: () => import('./features/parking/allocate/parking-allocate.component').then(m => m.ParkingAllocateComponent) },
          { path: 'lead-upload', data: { permission: 'lead_import.view' }, loadComponent: () => import('./features/lead-upload/lead-upload.component').then(m => m.LeadUploadComponent) },

          // Tenants
          { path: 'companies', data: { permission: 'companies.view' }, loadComponent: () => import('./features/companies/companies.component').then(m => m.CompaniesComponent) },
          { path: 'companies/:id', data: { permission: 'companies.view' }, loadComponent: () => import('./features/companies/company-detail/company-detail.component').then(m => m.CompanyDetailComponent) },

          // Management
          { path: 'assets', data: { permission: 'assets.view' }, loadComponent: () => import('./features/assets/assets.component').then(m => m.AssetsComponent) },
          { path: 'assets/create', data: { permission: 'assets.create' }, loadComponent: () => import('./features/assets/asset-create/asset-create.component').then(m => m.AssetCreateComponent) },
          { path: 'assets/labels', data: { permission: 'assets.view' }, loadComponent: () => import('./features/assets/asset-labels.component').then(m => m.AssetLabelsComponent) },
          { path: 'assets/:id', data: { permission: 'assets.view' }, loadComponent: () => import('./features/assets/asset-detail/asset-detail.component').then(m => m.AssetDetailComponent) },
          { path: 'assets/:id/edit', data: { permission: 'assets.edit' }, loadComponent: () => import('./features/assets/asset-create/asset-create.component').then(m => m.AssetCreateComponent) },
          { path: 'inventory', data: { permission: 'inventory.view' }, loadComponent: () => import('./features/inventory/inventory.component').then(m => m.InventoryComponent) },
          { path: 'inventory/items/new', data: { permission: 'inventory.create' }, loadComponent: () => import('./features/inventory/item-edit.component').then(m => m.ItemEditComponent) },
          { path: 'inventory/items/:id', data: { permission: 'inventory.view' }, loadComponent: () => import('./features/inventory/item-detail.component').then(m => m.ItemDetailComponent) },
          { path: 'inventory/items/:id/edit', data: { permission: 'inventory.edit' }, loadComponent: () => import('./features/inventory/item-edit.component').then(m => m.ItemEditComponent) },
          { path: 'inventory/requests/new', data: { permission: 'inventory.create' }, loadComponent: () => import('./features/inventory/purchase-request.component').then(m => m.PurchaseRequestComponent) },
          { path: 'inventory/requests/:id', data: { permission: 'inventory.view' }, loadComponent: () => import('./features/inventory/purchase-request.component').then(m => m.PurchaseRequestComponent) },
          { path: 'inventory/orders/new', data: { permission: 'inventory.create' }, loadComponent: () => import('./features/inventory/purchase-order.component').then(m => m.PurchaseOrderComponent) },
          { path: 'inventory/orders/:id', data: { permission: 'inventory.view' }, loadComponent: () => import('./features/inventory/purchase-order.component').then(m => m.PurchaseOrderComponent) },
          { path: 'vendors', data: { permission: 'assets.view' }, loadComponent: () => import('./features/vendors/vendors.component').then(m => m.VendorsComponent) },
          { path: 'vendors/:id', data: { permission: 'assets.view' }, loadComponent: () => import('./features/vendors/vendor-detail.component').then(m => m.VendorDetailComponent) },
          { path: 'maintenance', data: { permission: 'maintenance.view' }, loadComponent: () => import('./features/maintenance/maintenance.component').then(m => m.MaintenanceComponent) },
          { path: 'maintenance/create', data: { permission: 'maintenance.create' }, loadComponent: () => import('./features/maintenance/maintenance-create/maintenance-create.component').then(m => m.MaintenanceCreateComponent) },
          { path: 'maintenance/reports', data: { permission: ['reports.view', 'maintenance.view'] }, loadComponent: () => import('./features/maintenance/reports/maintenance-reports.component').then(m => m.MaintenanceReportsComponent) },
          { path: 'maintenance/plans', data: { permission: 'maintenance.view' }, loadComponent: () => import('./features/maintenance/plans/pm-plans.component').then(m => m.PmPlansComponent) },
          { path: 'maintenance/plans/new', data: { permission: 'maintenance.create' }, loadComponent: () => import('./features/maintenance/plans/pm-plan-edit.component').then(m => m.PmPlanEditComponent) },
          { path: 'maintenance/plans/:id', data: { permission: 'maintenance.view' }, loadComponent: () => import('./features/maintenance/plans/pm-plan-edit.component').then(m => m.PmPlanEditComponent) },
          { path: 'maintenance/:id', data: { permission: 'maintenance.view' }, loadComponent: () => import('./features/maintenance/maintenance-detail/maintenance-detail.component').then(m => m.MaintenanceDetailComponent) },
          { path: 'my-work', data: { permission: 'maintenance.view' }, loadComponent: () => import('./features/my-work/my-work.component').then(m => m.MyWorkComponent) },
          { path: 'visitors', data: { permission: 'visitors.view' }, loadComponent: () => import('./features/workplace/visitors.component').then(m => m.VisitorsComponent) },
          { path: 'bookings', data: { permission: 'bookings.view' }, loadComponent: () => import('./features/workplace/bookings.component').then(m => m.BookingsComponent) },
          { path: 'inspections', data: { permission: 'maintenance.view' }, loadComponent: () => import('./features/inspections/inspections.component').then(m => m.InspectionsComponent) },
          { path: 'inspections/:id', data: { permission: 'maintenance.view' }, loadComponent: () => import('./features/inspections/inspection-detail.component').then(m => m.InspectionDetailComponent) },
          { path: 'service-requests', data: { permission: 'maintenance.view' }, loadComponent: () => import('./features/service-portal/service-requests.component').then(m => m.ServiceRequestsComponent) },

          // Finance
          { path: 'quotations', data: { permission: 'quotations.view' }, loadComponent: () => import('./features/quotations/quotations.component').then(m => m.QuotationsComponent) },
          { path: 'quotations/create', data: { permission: 'quotations.create' }, loadComponent: () => import('./features/quotations/quotation-create/quotation-create.component').then(m => m.QuotationCreateComponent) },
          { path: 'billing', data: { permission: 'billing.view' }, loadComponent: () => import('./features/billing/billing.component').then(m => m.BillingComponent) },
          { path: 'billing/create', data: { permission: 'billing.create' }, loadComponent: () => import('./features/billing/bill-create/bill-create.component').then(m => m.BillCreateComponent) },
          { path: 'payments', data: { permission: 'payments.view' }, loadComponent: () => import('./features/payments/payments.component').then(m => m.PaymentsComponent) },

          // Insights
          { path: 'reports', data: { permission: 'reports.view' }, loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent) },
          { path: 'exports', data: { permission: 'reports.export' }, loadComponent: () => import('./features/exports/exports.component').then(m => m.ExportsComponent) },

          // System
          { path: 'notifications', data: { permission: 'notifications.view' }, loadComponent: () => import('./features/notifications/notifications.component').then(m => m.NotificationsComponent) },
          {
            path: 'settings',
            children: [
              { path: '', data: { permission: 'settings_*.view' }, loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent) },
              { path: 'organisation', data: { permission: 'settings_org.view' }, loadComponent: () => import('./features/settings/organisation/organisation.component').then(m => m.OrganisationComponent) },
              { path: 'appearance', data: { permission: 'settings_org.view' }, loadComponent: () => import('./features/settings/appearance/appearance.component').then(m => m.AppearanceComponent) },
              { path: 'building', data: { permission: 'settings_building.view' }, loadComponent: () => import('./features/settings/building-profile/building-profile.component').then(m => m.BuildingProfileComponent) },
              { path: 'users', data: { permission: 'settings_users.view' }, loadComponent: () => import('./features/settings/users/users.component').then(m => m.UsersComponent) },
              { path: 'roles', data: { permission: 'settings_roles.view' }, loadComponent: () => import('./features/settings/roles/roles.component').then(m => m.RolesComponent) },
              { path: 'approval', data: { permission: 'settings_approval.view' }, loadComponent: () => import('./features/settings/approval/approval.component').then(m => m.ApprovalComponent) },
              { path: 'channels', data: { permission: ['settings_channels.view', 'notifications.view'] }, loadComponent: () => import('./features/settings/channels/channels.component').then(m => m.ChannelsComponent) },
              { path: 'spaces', data: { permission: 'settings_spaces.view' }, loadComponent: () => import('./features/settings/spaces-config/spaces-config.component').then(m => m.SpacesConfigComponent) },
              { path: 'billing', data: { permission: 'settings_billing.view' }, loadComponent: () => import('./features/settings/billing-config/billing-config.component').then(m => m.BillingConfigComponent) },
              { path: 'ai-agent', data: { permission: 'ai.view' }, loadComponent: () => import('./features/settings/ai-agent/ai-agent.component').then(m => m.AiAgentComponent) },
              { path: 'maintenance', data: { permission: 'settings_cmms.view' }, loadComponent: () => import('./features/settings/maintenance-setup/maintenance-setup.component').then(m => m.MaintenanceSetupComponent) },
              { path: 'jobs', data: { permission: 'settings_jobs.view' }, loadComponent: () => import('./features/settings/jobs/jobs.component').then(m => m.JobsComponent) },
              { path: 'site-content', data: { permission: 'settings_site.view' }, loadComponent: () => import('./features/settings/site-content/site-content.component').then(m => m.SiteContentComponent) },
              { path: 'audit', data: { permission: 'settings_audit.view' }, loadComponent: () => import('./features/settings/audit/audit.component').then(m => m.AuditComponent) },
              { path: 'archive', data: { permission: 'archive.view' }, loadComponent: () => import('./features/settings/archive/archive.component').then(m => m.ArchiveComponent) },
              { path: 'contact-upload', data: { permission: 'lead_import.view' }, loadComponent: () => import('./features/settings/contact-upload/contact-upload.component').then(m => m.ContactUploadComponent) },
              { path: 'demo-sales', data: { permission: 'settings_billing.view' }, loadComponent: () => import('./features/settings/demo-sales/demo-sales.component').then(m => m.DemoSalesComponent) },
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
      }))
    ]
  }
];
