import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

interface KpiCard {
  label: string;
  value: string;
  sub?: string;
  icon: string;
  iconBg: string;
  iconColor: string;
  route?: string;
}

interface AttentionItem {
  icon: string;
  iconClass: string;
  text: string;
  action: string;
  route: string;
}

interface UpcomingItem {
  type: string;
  title: string;
  date: string;
  badge?: string;
  badgeClass?: string;
}

interface ActivityItem {
  icon: string;
  iconBg: string;
  text: string;
  time: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent {
  greeting = this.getGreeting();
  selectedBuilding = signal('All Buildings');

  kpiCards: KpiCard[] = [
    { label: 'Total Space', value: '1,24,500', sub: 'sq.ft · 78% occupied', icon: 'pi-th-large', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Occupancy', value: '97,100', sub: 'sq.ft · 42 spaces available', icon: 'pi-chart-pie', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Available', value: '27,400', sub: 'sq.ft · 8 same-size requests', icon: 'pi-inbox', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'Active Tenants', value: '34', sub: 'with dues: 12', icon: 'pi-users', iconBg: '#f0fdf4', iconColor: '#15803d' },
    { label: 'Pending Amount', value: '₹18,45,000', sub: 'due this month', icon: 'pi-indian-rupee', iconBg: '#fef2f2', iconColor: '#dc2626' },
    { label: 'Allocated', value: '28', sub: 'tenants booked', icon: 'pi-check-circle', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Available Parking', value: '45', sub: 'free slots', icon: 'pi-car', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'New Requests', value: '7', sub: 'parking: 3, floor: 4', icon: 'pi-bell', iconBg: '#fff8e8', iconColor: '#a27d17' },
  ];

  attentionItems: AttentionItem[] = [
    { icon: 'pi-id-card', iconClass: 'att-blue', text: '3 registrations to verify', action: 'Review', route: '/companies' },
    { icon: 'pi-file', iconClass: 'att-amber', text: '2 quotations awaiting tenant reply', action: 'Follow up', route: '/quotations' },
    { icon: 'pi-check-square', iconClass: 'att-green', text: '1 quotation ready for allocation', action: 'Allocate', route: '/spaces/allocate' },
    { icon: 'pi-users', iconClass: 'att-blue', text: '5 new leads need review', action: 'Review Leads', route: '/business-hub' },
    { icon: 'pi-car', iconClass: 'att-amber', text: '2 parking requests pending', action: 'Review', route: '/parking' },
    { icon: 'pi-box', iconClass: 'att-red', text: '1 space becoming available in 7 days', action: 'View', route: '/spaces' },
    { icon: 'pi-wrench', iconClass: 'att-red', text: '3 maintenance tickets close to SLA', action: 'Assign', route: '/maintenance' },
    { icon: 'pi-receipt', iconClass: 'att-amber', text: '2 drafted bills waiting approval', action: 'Approve', route: '/billing' },
    { icon: 'pi-credit-card', iconClass: 'att-red', text: '₹4,20,000 large overdue amount', action: 'Collect', route: '/payments' },
  ];

  insightCards = [
    { label: 'Vacancy > 30 days', value: '3', sub: 'spaces flagged', color: '#dc2626' },
    { label: 'High-value Spaces', value: '5', sub: 'at premium rates', color: '#15803d' },
    { label: 'Largest Outstanding', value: '₹8,50,000', sub: 'tenant: Nexus Corp', color: '#a27d17' },
  ];

  upcomingItems: UpcomingItem[] = [
    { type: 'renewal', title: 'TechPark Solutions — Lease renewal', date: '5 Dec 2026', badge: 'Renewal', badgeClass: 'badge-amber' },
    { type: 'visit', title: 'Bright Interiors — Site visit', date: '6 Dec 2026', badge: 'Visit', badgeClass: 'badge-blue' },
    { type: 'maintenance', title: 'Generator PM — Building A', date: '7 Dec 2026', badge: 'Maintenance', badgeClass: 'badge-green' },
    { type: 'renewal', title: 'DataSync Ltd — Lease expires', date: '12 Dec 2026', badge: 'Expiring', badgeClass: 'badge-red' },
  ];

  activityFeed: ActivityItem[] = [
    { icon: 'pi-user-plus', iconBg: '#eff6ff', text: 'New company registered: Greenfield Corp', time: '12 min ago' },
    { icon: 'pi-file', iconBg: '#ecfdf5', text: 'Quotation QTN-0042 sent to Nexus Corp', time: '34 min ago' },
    { icon: 'pi-credit-card', iconBg: '#f0fdf4', text: 'Payment ₹2,45,000 received from TechPark', time: '1 hr ago' },
    { icon: 'pi-wrench', iconBg: '#fff8e8', text: 'Maintenance task MNT-089 completed', time: '2 hr ago' },
    { icon: 'pi-check-circle', iconBg: '#eff6ff', text: 'Space 4F-201 allocated to BrightLine', time: '3 hr ago' },
    { icon: 'pi-bell', iconBg: '#fef2f2', text: 'Lease renewal alert: DataSync Ltd (30 days)', time: '5 hr ago' },
  ];

  // Chart data placeholder
  chartMonths = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  chartThisYear = [18, 22, 19, 25, 21, 28];
  chartLastYear = [14, 16, 20, 18, 17, 22];
  chartMax = 30;

  private getGreeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }
}
