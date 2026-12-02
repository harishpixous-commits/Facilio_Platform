import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-buildings',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './buildings.component.html',
  styleUrl: './buildings.component.scss'
})
export class BuildingsComponent {
  activeTab = signal<'overview' | 'floors' | 'rooms' | 'staff' | 'devices' | 'maintenance' | 'documents' | 'utilities'>('overview');

  summaryCards = [
    { label: 'Total Floors', value: '12', icon: 'pi-building', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Occupied / Available', value: '86 / 24', icon: 'pi-th-large', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Staff Present', value: '18', icon: 'pi-users', iconBg: '#f0f4fb', iconColor: '#3a56bd' },
    { label: 'Infrastructure', value: 'Healthy', icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Maintenance Open', value: '5', icon: 'pi-wrench', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'Tickets', value: '3', icon: 'pi-ticket', iconBg: '#fef2f2', iconColor: '#dc2626' },
  ];

  floors = [
    { name: 'Ground Floor', rooms: 12, occupied: 10, available: 2, staff: 3, maintenance: 0, status: 'active' },
    { name: '1st Floor', rooms: 14, occupied: 12, available: 2, staff: 2, maintenance: 1, status: 'active' },
    { name: '2nd Floor', rooms: 14, occupied: 14, available: 0, staff: 2, maintenance: 0, status: 'active' },
    { name: '3rd Floor', rooms: 12, occupied: 10, available: 2, staff: 3, maintenance: 2, status: 'active' },
    { name: '4th Floor', rooms: 10, occupied: 8, available: 2, staff: 2, maintenance: 0, status: 'active' },
    { name: '5th Floor', rooms: 10, occupied: 6, available: 4, staff: 1, maintenance: 1, status: 'active' },
    { name: '6th Floor', rooms: 10, occupied: 8, available: 2, staff: 2, maintenance: 0, status: 'active' },
    { name: '7th Floor', rooms: 8, occupied: 5, available: 3, staff: 1, maintenance: 1, status: 'renovation' },
    { name: 'Basement', rooms: 6, occupied: 3, available: 3, staff: 1, maintenance: 0, status: 'active' },
    { name: 'Terrace', rooms: 4, occupied: 0, available: 4, staff: 1, maintenance: 0, status: 'inactive' },
  ];

  rooms = [
    { room: '1F-101', floor: '1st Floor', type: 'Office', area: '1,200 sq.ft', occupant: 'TechPark Solutions', rent: '₹60,000', leaseEnd: '15 Mar 2027', status: 'occupied' },
    { room: '1F-102', floor: '1st Floor', type: 'Office', area: '800 sq.ft', occupant: '—', rent: '—', leaseEnd: '—', status: 'available' },
    { room: '2F-201', floor: '2nd Floor', type: 'Retail', area: '1,500 sq.ft', occupant: 'CloudNine Retail', rent: '₹85,000', leaseEnd: '30 Jun 2027', status: 'occupied' },
    { room: '3F-301', floor: '3rd Floor', type: 'Warehouse', area: '2,000 sq.ft', occupant: 'DataSync Ltd', rent: '₹90,000', leaseEnd: '10 Jan 2027', status: 'occupied' },
    { room: '4F-401', floor: '4th Floor', type: 'Office', area: '1,800 sq.ft', occupant: '—', rent: '—', leaseEnd: '—', status: 'reserved' },
    { room: '5F-501', floor: '5th Floor', type: 'Office', area: '1,000 sq.ft', occupant: '—', rent: '—', leaseEnd: '—', status: 'maintenance' },
    { room: 'GF-01', floor: 'Ground Floor', type: 'Retail', area: '2,500 sq.ft', occupant: 'Nexus Technologies', rent: '₹1,25,000', leaseEnd: '20 Sep 2027', status: 'occupied' },
  ];

  actions = [
    { text: 'Maintenance approval pending — Lift repair (Floor 3)', action: 'Approve', icon: 'pi-wrench', iconClass: 'att-amber' },
    { text: 'Fire safety certificate expiring in 15 days', action: 'Upload', icon: 'pi-shield', iconClass: 'att-red' },
    { text: 'Lease renewal due — TechPark Solutions (30 days)', action: 'Review', icon: 'pi-file', iconClass: 'att-blue' },
  ];

  getStatusClass(status: string): string {
    const map: Record<string, string> = { occupied: 'status-success', available: 'status-available', reserved: 'status-warning', maintenance: 'status-error', active: 'status-success', inactive: 'status-muted', renovation: 'status-warning' };
    return map[status] || '';
  }
}
