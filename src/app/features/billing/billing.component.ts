import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-billing',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './billing.component.html',
  styleUrl: './billing.component.scss'
})
export class BillingComponent {
  kpiCards = [
    { label: 'Total Bills', value: '86', icon: 'pi-receipt', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Revenue This Month', value: '₹32,50,000', icon: 'pi-indian-rupee', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Overdue', value: '₹8,20,000', icon: 'pi-exclamation-triangle', iconBg: '#fef2f2', iconColor: '#dc2626' },
    { label: 'Paid', value: '₹24,30,000', icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Pending', value: '₹6,40,000', icon: 'pi-clock', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'This Week', value: '₹4,80,000', icon: 'pi-calendar', iconBg: '#f0f4fb', iconColor: '#3a56bd' },
    { label: 'Collected %', value: '74%', icon: 'pi-chart-pie', iconBg: '#ecfdf5', iconColor: '#15803d' },
  ];

  statusOverview = [
    { label: 'Draft', count: 8, cls: 'ov-muted' },
    { label: 'Sent', count: 22, cls: 'ov-info' },
    { label: 'Due', count: 15, cls: 'ov-warning' },
    { label: 'Overdue', count: 6, cls: 'ov-error' },
    { label: 'Partially Paid', count: 4, cls: 'ov-amber' },
    { label: 'Paid', count: 28, cls: 'ov-success' },
    { label: 'Cancelled', count: 3, cls: 'ov-muted' },
  ];

  reminders = [
    { text: 'Nexus Technologies — ₹2,45,000 overdue by 15 days', action: 'Send reminder' },
    { text: 'Greenfield Corp — ₹1,80,000 overdue by 7 days', action: 'Send reminder' },
    { text: 'DataSync Ltd — ₹95,000 due in 3 days', action: 'Follow up' },
  ];

  bills = [
    { tenant: 'TechPark Solutions', invoiceId: 'INV-2026-0042', status: 'Paid', statusCls: 'st-success', amount: '₹2,45,000', billingPeriod: 'Nov 2026', dueDate: '15 Nov 2026', action: 'View receipt' },
    { tenant: 'CloudNine Retail', invoiceId: 'INV-2026-0043', status: 'Sent', statusCls: 'st-info', amount: '₹85,000', billingPeriod: 'Nov 2026', dueDate: '20 Nov 2026', action: 'Send reminder' },
    { tenant: 'Nexus Technologies', invoiceId: 'INV-2026-0044', status: 'Overdue', statusCls: 'st-error', amount: '₹2,45,000', billingPeriod: 'Oct 2026', dueDate: '15 Oct 2026', action: 'Send reminder' },
    { tenant: 'DataSync Ltd', invoiceId: 'INV-2026-0045', status: 'Due', statusCls: 'st-warning', amount: '₹90,000', billingPeriod: 'Nov 2026', dueDate: '10 Dec 2026', action: 'Review' },
    { tenant: 'Greenfield Corp', invoiceId: 'INV-2026-0046', status: 'Draft', statusCls: 'st-muted', amount: '₹1,80,000', billingPeriod: 'Nov 2026', dueDate: '—', action: 'Send bill' },
    { tenant: 'Meridian Interiors', invoiceId: 'INV-2026-0047', status: 'Partially Paid', statusCls: 'st-warning', amount: '₹78,000', billingPeriod: 'Nov 2026', dueDate: '25 Nov 2026', action: 'Collect balance' },
  ];
}
