import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-assets',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './assets.component.html',
  styleUrl: './assets.component.scss'
})
export class AssetsComponent {
  activeTab = signal<'inventory' | 'purchase'>('inventory');

  kpiCards = [
    { label: 'Total Assets', value: '124', sub: 'across 5 categories', icon: 'pi-box', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Active Assets', value: '108', icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Under Service', value: '8', icon: 'pi-wrench', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'Warranty Expiring', value: '5', sub: 'in 30 days', icon: 'pi-shield', iconBg: '#fef2f2', iconColor: '#dc2626' },
    { label: 'Asset Value', value: '₹1.2 Cr', icon: 'pi-indian-rupee', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Payment Pending', value: '₹3,45,000', icon: 'pi-credit-card', iconBg: '#fff8e8', iconColor: '#a27d17' },
  ];

  assets = [
    { name: 'Elevator #1', id: 'AST-001', category: 'Lifts', location: 'Building A, Lobby', assignee: 'Vendor: LiftTech', maintenance: 'Up to date', payment: 'Paid', status: 'Active', statusCls: 'st-active' },
    { name: 'Elevator #2', id: 'AST-002', category: 'Lifts', location: 'Building A, Lobby', assignee: 'Vendor: LiftTech', maintenance: 'Due soon', payment: 'Paid', status: 'Active', statusCls: 'st-active' },
    { name: 'Diesel Generator', id: 'AST-003', category: 'Power', location: 'Building A, Basement', assignee: 'PowerGen Services', maintenance: 'Overdue', payment: 'Pending', status: 'Maintenance', statusCls: 'st-maintenance' },
    { name: 'HVAC Unit - 5F', id: 'AST-004', category: 'HVAC', location: 'Building A, Floor 5', assignee: 'CoolAir Corp', maintenance: 'Up to date', payment: 'Paid', status: 'Active', statusCls: 'st-active' },
    { name: 'Fire Alarm System', id: 'AST-005', category: 'Fire Safety', location: 'All Floors', assignee: 'SafeGuard Ltd', maintenance: 'Due soon', payment: 'Pending', status: 'Active', statusCls: 'st-active' },
    { name: 'Water Pump #1', id: 'AST-006', category: 'Plumbing', location: 'Building A, Basement', assignee: 'AquaTech', maintenance: 'Up to date', payment: 'Paid', status: 'Active', statusCls: 'st-active' },
    { name: 'CCTV Cameras', id: 'AST-007', category: 'Security', location: 'All Floors', assignee: 'SecureVision', maintenance: 'Up to date', payment: 'Paid', status: 'Active', statusCls: 'st-active' },
    { name: 'Solar Panel Array', id: 'AST-008', category: 'Power', location: 'Terrace', assignee: 'SunPower Inc', maintenance: 'Up to date', payment: 'Paid', status: 'Pending', statusCls: 'st-pending' },
  ];
}
