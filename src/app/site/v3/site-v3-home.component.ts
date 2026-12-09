import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** The new landing page: editorial hero, product proof and the module map. */
@Component({
  selector: 'site-v3-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './site-v3-home.component.html'
})
export class SiteV3HomeComponent {
  readonly modules = [
    { title: 'Assets', text: 'Register, hierarchy, meters, QR labels and the public scan page.', to: '/assets' },
    { title: 'Maintenance', text: 'Work orders with SLA clocks, checklists, parts, labour and approval.', to: '/maintenance' },
    { title: 'Inspections', text: 'Phone checklists, photo proof, failed items that raise work orders.', to: '/inspections' },
    { title: 'Tenants & leasing', text: 'Companies, spaces, allocations, quotations and renewals.', to: '/business-hub' },
    { title: 'Billing', text: 'Invoices, receipts, reminders and the money view per building.', to: '/billing' },
    { title: 'Inventory', text: 'Stores, stock ledger, purchase requests, orders and receipts.', to: '/inventory' },
    { title: 'Vendors', text: 'Contracts, AMC renewals and a scorecard built from real jobs.', to: '/vendors' },
    { title: 'Workplace', text: 'Visitor passes, room booking and the tenant service portal.', to: '/visitors' }
  ];

  readonly steps = [
    { n: '01', title: 'Connect', text: 'Load buildings, assets and tenants once. The register becomes the source of truth for every module.' },
    { n: '02', title: 'Operate', text: 'Technicians work from a phone. Managers see SLA risk before it becomes a complaint.' },
    { n: '03', title: 'Account', text: 'Leases, invoices and vendor costs land in one ledger, so a building has a profit line, not a folder.' }
  ];
}
