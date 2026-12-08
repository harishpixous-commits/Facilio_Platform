export interface NavGroup {
  label: string;
  items: NavItem[];
}

export interface NavItem {
  label: string;
  icon: string;
  route: string;
  badge?: number;
  roles?: string[];
  /** Shown only to users holding one of these permission keys. */
  permission?: string | string[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', icon: 'pi pi-th-large', route: '/app', permission: 'dashboard.view' },
      { label: 'My work', icon: 'pi pi-briefcase', route: '/app/my-work', permission: 'maintenance.view' },
      { label: 'Business Hub', icon: 'pi pi-chart-line', route: '/app/business-hub', permission: ['leads.view', 'reports.view'] },
    ]
  },
  {
    label: 'Allocation',
    items: [
      { label: 'Buildings', icon: 'pi pi-building', route: '/app/buildings', permission: 'buildings.view' },
      { label: 'Spaces', icon: 'pi pi-table', route: '/app/spaces', permission: 'spaces.view' },
      { label: 'Parking', icon: 'pi pi-car', route: '/app/parking', permission: 'parking.view' },
    ]
  },
  {
    label: 'Tenants',
    items: [
      { label: 'Companies', icon: 'pi pi-users', route: '/app/companies', permission: 'companies.view' },
    ]
  },
  {
    label: 'Management',
    items: [
      { label: 'Assets', icon: 'pi pi-box', route: '/app/assets', permission: 'assets.view' },
      { label: 'Maintenance', icon: 'pi pi-wrench', route: '/app/maintenance', permission: 'maintenance.view' },
      { label: 'Maintenance reports', icon: 'pi pi-chart-pie', route: '/app/maintenance/reports', permission: ['reports.view', 'maintenance.export'] },
      { label: 'Inspections', icon: 'pi pi-check-square', route: '/app/inspections', permission: 'maintenance.view' },
      { label: 'Service requests', icon: 'pi pi-inbox', route: '/app/service-requests', permission: 'maintenance.view' },
      { label: 'Inventory', icon: 'pi pi-warehouse', route: '/app/inventory', permission: 'inventory.view' },
      { label: 'Vendors', icon: 'pi pi-truck', route: '/app/vendors', permission: 'assets.view' },
    ]
  },
  {
    label: 'Workplace',
    items: [
      { label: 'Visitors', icon: 'pi pi-id-card', route: '/app/visitors', permission: 'visitors.view' },
      { label: 'Room booking', icon: 'pi pi-calendar', route: '/app/bookings', permission: 'bookings.view' },
    ]
  },
  {
    label: 'Finance',
    items: [
      { label: 'Quotations', icon: 'pi pi-file', route: '/app/quotations', permission: 'quotations.view' },
      { label: 'Billing', icon: 'pi pi-receipt', route: '/app/billing', permission: 'billing.view' },
      { label: 'Payments', icon: 'pi pi-credit-card', route: '/app/payments', permission: 'payments.view' },
    ]
  },
  {
    label: 'Insights',
    items: [
      { label: 'Reports', icon: 'pi pi-chart-bar', route: '/app/reports', permission: 'reports.view' },
      { label: 'Exports', icon: 'pi pi-file-export', route: '/app/exports', permission: 'reports.export' },
    ]
  },
  {
    label: 'System',
    items: [
      { label: 'Notifications', icon: 'pi pi-bell', route: '/app/notifications', permission: 'notifications.view' },
      { label: 'Demo and Payments', icon: 'pi pi-credit-card', route: '/app/settings/demo-sales', permission: 'settings_billing.view' },
      { label: 'Settings', icon: 'pi pi-cog', route: '/app/settings', permission: 'settings_*.view' },
    ]
  }
];
