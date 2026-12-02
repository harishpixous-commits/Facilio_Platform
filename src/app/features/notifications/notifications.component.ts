import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

interface Notification {
  id: number; icon: string; iconBg: string; title: string; text: string; time: string; read: boolean; category: string; link: string;
}

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="notifications-page">
      <div class="page-header">
        <h1>Notifications</h1>
        <button class="btn-link" (click)="markAllRead()"><i class="pi pi-check-circle"></i> Mark all as read</button>
      </div>

      <div class="notif-tabs">
        @for (tab of tabs; track tab.key) {
          <button class="notif-tab" [class.active]="activeTab() === tab.key" (click)="activeTab.set(tab.key)">
            {{ tab.label }}
            @if (tab.count > 0) { <span class="tab-badge">{{ tab.count }}</span> }
          </button>
        }
      </div>

      <div class="notif-list">
        @for (group of groupedNotifications(); track group.label) {
          <div class="notif-group-label">{{ group.label }}</div>
          @for (n of group.items; track n.id) {
            <a class="notif-item" [class.unread]="!n.read" [routerLink]="n.link">
              <div class="notif-icon" [style.background]="n.iconBg"><i class="pi" [class]="n.icon"></i></div>
              <div class="notif-body">
                <div class="notif-title">{{ n.title }}</div>
                <div class="notif-text">{{ n.text }}</div>
              </div>
              <div class="notif-time">{{ n.time }}</div>
              @if (!n.read) { <div class="notif-dot"></div> }
            </a>
          }
        }

        @if (filteredNotifications().length === 0) {
          <div class="empty-state">
            <div class="empty-icon"><i class="pi pi-bell-slash"></i></div>
            <div class="empty-title">You are all caught up</div>
            <div class="empty-text">No new notifications to show.</div>
          </div>
        }
      </div>
    </div>
  `,
  styleUrl: './notifications.component.scss'
})
export class NotificationsComponent {
  activeTab = signal<'all' | 'unread' | 'read'>('all');

  notifications: Notification[] = [
    { id: 1, icon: 'pi-credit-card', iconBg: '#ecfdf5', title: 'Payment received', text: '₹2,45,000 from TechPark Solutions — Invoice INV-0034', time: '12 min ago', read: false, category: 'payments', link: '/payments' },
    { id: 2, icon: 'pi-wrench', iconBg: '#fff8e8', title: 'Maintenance overdue', text: 'Lift #2 repair — Building A, Floor 3. Assigned: Suresh K.', time: '34 min ago', read: false, category: 'maintenance', link: '/maintenance' },
    { id: 3, icon: 'pi-file', iconBg: '#eff6ff', title: 'Quotation viewed', text: 'QTN-0042 viewed by Nexus Technologies contact', time: '1 hr ago', read: false, category: 'quotations', link: '/quotations' },
    { id: 4, icon: 'pi-user-plus', iconBg: '#eff6ff', title: 'New company registered', text: 'Greenfield Corp — awaiting verification', time: '2 hr ago', read: true, category: 'companies', link: '/companies' },
    { id: 5, icon: 'pi-check-circle', iconBg: '#ecfdf5', title: 'Space allocated', text: 'Space 4F-201 allocated to BrightLine Studios', time: '3 hr ago', read: true, category: 'operations', link: '/spaces' },
    { id: 6, icon: 'pi-calendar', iconBg: '#fff8e8', title: 'Lease renewal reminder', text: 'DataSync Ltd lease expires in 30 days', time: '5 hr ago', read: true, category: 'companies', link: '/companies' },
    { id: 7, icon: 'pi-receipt', iconBg: '#eff6ff', title: 'Bill generated', text: 'Monthly bill for December 2026 generated for 28 tenants', time: 'Yesterday', read: true, category: 'billing', link: '/billing' },
    { id: 8, icon: 'pi-users', iconBg: '#ecfdf5', title: 'Lead converted', text: 'Meridian Interiors converted to customer', time: 'Yesterday', read: true, category: 'leads', link: '/business-hub' },
    { id: 9, icon: 'pi-shield', iconBg: '#fef2f2', title: 'Document expiring', text: 'Fire safety certificate expires in 15 days', time: '2 days ago', read: true, category: 'documents', link: '/buildings' },
    { id: 10, icon: 'pi-car', iconBg: '#eff6ff', title: 'Parking request', text: 'New 4-wheeler parking request from DataSync Ltd', time: '2 days ago', read: true, category: 'parking', link: '/parking' },
  ];

  get tabs() {
    const unread = this.notifications.filter(n => !n.read).length;
    const read = this.notifications.filter(n => n.read).length;
    return [
      { key: 'all' as const, label: 'All', count: this.notifications.length },
      { key: 'unread' as const, label: 'Unread', count: unread },
      { key: 'read' as const, label: 'Read', count: 0 },
    ];
  }

  filteredNotifications() {
    if (this.activeTab() === 'unread') return this.notifications.filter(n => !n.read);
    if (this.activeTab() === 'read') return this.notifications.filter(n => n.read);
    return this.notifications;
  }

  groupedNotifications() {
    const items = this.filteredNotifications();
    const groups: { label: string; items: Notification[] }[] = [];
    const today: Notification[] = [];
    const yesterday: Notification[] = [];
    const older: Notification[] = [];

    for (const n of items) {
      if (n.time.includes('min') || n.time.includes('hr')) today.push(n);
      else if (n.time.includes('Yesterday')) yesterday.push(n);
      else older.push(n);
    }

    if (today.length) groups.push({ label: 'Today', items: today });
    if (yesterday.length) groups.push({ label: 'Yesterday', items: yesterday });
    if (older.length) groups.push({ label: 'Older', items: older });
    return groups;
  }

  markAllRead() {
    this.notifications.forEach(n => n.read = true);
  }
}
