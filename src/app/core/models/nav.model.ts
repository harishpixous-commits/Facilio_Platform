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
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', icon: 'pi pi-th-large', route: '/app' },
      { label: 'Business Hub', icon: 'pi pi-chart-line', route: '/app/business-hub' },
    ]
  },
  {
    label: 'Allocation',
    items: [
      { label: 'Buildings', icon: 'pi pi-building', route: '/app/buildings' },
      { label: 'Spaces', icon: 'pi pi-table', route: '/app/spaces' },
      { label: 'Parking', icon: 'pi pi-car', route: '/app/parking' },
    ]
  },
  {
    label: 'Tenants',
    items: [
      { label: 'Companies', icon: 'pi pi-users', route: '/app/companies' },
    ]
  },
  {
    label: 'Management',
    items: [
      { label: 'Assets', icon: 'pi pi-box', route: '/app/assets' },
      { label: 'Maintenance', icon: 'pi pi-wrench', route: '/app/maintenance' },
    ]
  },
  {
    label: 'Finance',
    items: [
      { label: 'Quotations', icon: 'pi pi-file', route: '/app/quotations' },
      { label: 'Billing', icon: 'pi pi-receipt', route: '/app/billing' },
      { label: 'Payments', icon: 'pi pi-credit-card', route: '/app/payments' },
    ]
  },
  {
    label: 'Insights',
    items: [
      { label: 'Reports', icon: 'pi pi-chart-bar', route: '/app/reports' },
    ]
  },
  {
    label: 'System',
    items: [
      { label: 'Notifications', icon: 'pi pi-bell', route: '/app/notifications' },
      { label: 'Demo and Payments', icon: 'pi pi-credit-card', route: '/app/settings/demo-sales' },
      { label: 'Settings', icon: 'pi pi-cog', route: '/app/settings' },
    ]
  }
];
