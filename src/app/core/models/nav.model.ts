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
      { label: 'Dashboard', icon: 'pi pi-th-large', route: '/' },
      { label: 'Business Hub', icon: 'pi pi-chart-line', route: '/business-hub' },
    ]
  },
  {
    label: 'Allocation',
    items: [
      { label: 'Buildings', icon: 'pi pi-building', route: '/buildings' },
      { label: 'Spaces', icon: 'pi pi-table', route: '/spaces' },
      { label: 'Parking', icon: 'pi pi-car', route: '/parking' },
    ]
  },
  {
    label: 'Tenants',
    items: [
      { label: 'Companies', icon: 'pi pi-users', route: '/companies' },
    ]
  },
  {
    label: 'Management',
    items: [
      { label: 'Assets', icon: 'pi pi-box', route: '/assets' },
      { label: 'Maintenance', icon: 'pi pi-wrench', route: '/maintenance' },
    ]
  },
  {
    label: 'Finance',
    items: [
      { label: 'Quotations', icon: 'pi pi-file', route: '/quotations' },
      { label: 'Billing', icon: 'pi pi-receipt', route: '/billing' },
      { label: 'Payments', icon: 'pi pi-credit-card', route: '/payments' },
    ]
  },
  {
    label: 'Insights',
    items: [
      { label: 'Reports', icon: 'pi pi-chart-bar', route: '/reports' },
    ]
  },
  {
    label: 'System',
    items: [
      { label: 'Notifications', icon: 'pi pi-bell', route: '/notifications' },
      { label: 'Settings', icon: 'pi pi-cog', route: '/settings' },
    ]
  }
];
