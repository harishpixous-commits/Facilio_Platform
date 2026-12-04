import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

interface SettingsCard {
  title: string;
  description: string;
  icon: string;
  route: string;
  iconBg: string;
  iconColor: string;
}

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss'
})
export class SettingsComponent {
  cards: SettingsCard[] = [
    { title: 'Building Profile', description: 'Building information, address, contacts, documents and branding', icon: 'pi-building', route: '/app/settings/building', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { title: 'Users', description: 'Invite, change roles, disable and manage user accounts', icon: 'pi-users', route: '/app/settings/users', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { title: 'Roles and Privileges', description: 'Define roles, module permissions and scope access', icon: 'pi-shield', route: '/app/settings/roles', iconBg: '#f0f4fb', iconColor: '#3a56bd' },
    { title: 'Approval Workflow', description: 'Set thresholds for quotation, maintenance, expense and refund approvals', icon: 'pi-check-square', route: '/app/settings/approval', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { title: 'Channels and Notifications', description: 'Configure email, SMS, push and in-app alert categories', icon: 'pi-bell', route: '/app/settings/channels', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { title: 'Space and Parking Configuration', description: 'Default rates, space types, parking types, waitlist and reallocation rules', icon: 'pi-th-large', route: '/app/settings/spaces', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { title: 'Billing and Payment Configuration', description: 'Invoice defaults, billing cycle, late fees, GST, payment methods and reminders', icon: 'pi-credit-card', route: '/app/settings/billing', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { title: 'AI Agent', description: 'Choose the provider and model behind the assistant, and tune its prompt', icon: 'pi-microchip-ai', route: '/app/settings/ai-agent', iconBg: '#f5f3ff', iconColor: '#5b47c9' },
    { title: 'Maintenance Setup', description: 'Maintenance teams and their members, and SLA response and resolution targets for each priority', icon: 'pi-wrench', route: '/app/settings/maintenance', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { title: 'Site Content', description: 'Change the logo, announcement, navigation labels, AI agents and any page text, image, video or link', icon: 'pi-globe', route: '/app/settings/site-content', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { title: 'Demo and Payments', description: 'Schedule demo requests, issue one-time access, manage product orders and paste the payment gateway keys', icon: 'pi-credit-card', route: '/app/settings/demo-sales', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { title: 'Audit Logs', description: 'View who changed what, filter by module and user, export CSV', icon: 'pi-history', route: '/app/settings/audit', iconBg: '#f3f4f6', iconColor: '#6b7280' },
    { title: 'Contact Upload', description: 'Import leads from CSV, Excel or external files', icon: 'pi-upload', route: '/app/settings/contact-upload', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { title: 'Archived Data', description: 'View and restore archived or deleted records across all modules', icon: 'pi-folder', route: '/app/settings/archive', iconBg: '#f3f4f6', iconColor: '#6b7280' },
  ];
}
