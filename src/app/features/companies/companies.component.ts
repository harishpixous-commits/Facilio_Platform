import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-companies',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './companies.component.html',
  styleUrl: './companies.component.scss'
})
export class CompaniesComponent {
  kpiCards = [
    { label: 'Total Companies', value: '48', icon: 'pi-users', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Active Companies', value: '34', icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'New This Month', value: '4', icon: 'pi-user-plus', iconBg: '#f0f4fb', iconColor: '#3a56bd' },
    { label: 'Open Requests', value: '8', sub: 'critical', icon: 'pi-exclamation-circle', iconBg: '#fef2f2', iconColor: '#dc2626' },
    { label: 'Pending Payments', value: '₹12,40,000', sub: 'due', icon: 'pi-indian-rupee', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'Renewals Due', value: '6', sub: 'within 30 days', icon: 'pi-calendar', iconBg: '#fff8e8', iconColor: '#a27d17' },
  ];

  attentionItems = [
    { text: '3 companies with overdue payments exceeding 30 days', action: 'Remind', icon: 'pi-credit-card', cls: 'att-red' },
    { text: '2 contracts expiring this month — renewal discussion needed', action: 'Renew', icon: 'pi-file', cls: 'att-amber' },
    { text: '1 parking request pending — Nexus Technologies', action: 'Review', icon: 'pi-car', cls: 'att-blue' },
    { text: '2 open maintenance requests marked critical', action: 'Resolve', icon: 'pi-wrench', cls: 'att-red' },
  ];

  companies = [
    { number: 'TEN-0012', name: 'TechPark Solutions', industry: 'IT Services', space: '3,200 sq.ft', location: '1F, 2F', employees: 45, openRequests: 1, payment: 'On time', renewal: '15 Mar 2027', status: 'active' },
    { number: 'TEN-0015', name: 'CloudNine Retail', industry: 'Retail', space: '1,500 sq.ft', location: 'GF', employees: 12, openRequests: 0, payment: 'On time', renewal: '30 Jun 2027', status: 'active' },
    { number: 'TEN-0018', name: 'Nexus Technologies', industry: 'Electronics', space: '2,500 sq.ft', location: 'GF', employees: 28, openRequests: 2, payment: 'Overdue', renewal: '20 Sep 2027', status: 'active' },
    { number: 'TEN-0021', name: 'DataSync Ltd', industry: 'IT Services', space: '1,200 sq.ft', location: '3F', employees: 18, openRequests: 0, payment: 'On time', renewal: '10 Jan 2027', status: 'active' },
    { number: 'TEN-0024', name: 'Greenfield Corp', industry: 'Manufacturing', space: '2,000 sq.ft', location: '3F', employees: 35, openRequests: 3, payment: 'Pending', renewal: '05 Dec 2026', status: 'active' },
    { number: 'TEN-0027', name: 'BrightLine Studios', industry: 'Media', space: '—', location: '—', employees: 20, openRequests: 0, payment: '—', renewal: '—', status: 'prospect' },
    { number: 'TEN-0030', name: 'Meridian Interiors', industry: 'Interior Design', space: '1,500 sq.ft', location: '5F', employees: 8, openRequests: 1, payment: 'On time', renewal: '28 Feb 2027', status: 'active' },
    { number: 'TEN-0033', name: 'Pinnacle Corp', industry: 'Consulting', space: '—', location: '—', employees: 15, openRequests: 0, payment: '—', renewal: '—', status: 'inactive' },
  ];

  getStatusClass(s: string): string {
    return ({ active: 'st-success', prospect: 'st-info', inactive: 'st-muted' } as any)[s] || '';
  }

  getPaymentClass(p: string): string {
    return ({ 'On time': 'st-success', 'Overdue': 'st-error', 'Pending': 'st-warning' } as any)[p] || '';
  }
}
