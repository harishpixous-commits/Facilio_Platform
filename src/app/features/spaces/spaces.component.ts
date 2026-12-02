import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-spaces',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './spaces.component.html',
  styleUrl: './spaces.component.scss'
})
export class SpacesComponent {
  viewMode = signal<'list' | 'layout'>('list');

  kpiCards = [
    { label: 'Total Space', value: '1,24,500 sq.ft', icon: 'pi-th-large', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Available', value: '27,400 sq.ft', icon: 'pi-inbox', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Occupied', value: '89,600 sq.ft', icon: 'pi-check-circle', iconBg: '#f0f4fb', iconColor: '#3a56bd' },
    { label: 'Reserved', value: '4,500 sq.ft', icon: 'pi-bookmark', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'Occupancy Rate', value: '78%', icon: 'pi-chart-pie', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Vacant 30+ days', value: '3', icon: 'pi-exclamation-triangle', iconBg: '#fef2f2', iconColor: '#dc2626' },
    { label: 'Becoming Available', value: '5', icon: 'pi-calendar', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'Maintenance', value: '2', icon: 'pi-wrench', iconBg: '#fef2f2', iconColor: '#dc2626' },
  ];

  spaces = [
    { space: '1F-101', floor: '1st Floor', area: '1,200', type: 'Office', status: 'occupied', tenant: 'TechPark Solutions', rent: '₹60,000', action: 'View' },
    { space: '1F-102', floor: '1st Floor', area: '800', type: 'Office', status: 'available', tenant: '—', rent: '—', action: 'Allocate' },
    { space: '2F-201', floor: '2nd Floor', area: '1,500', type: 'Retail', status: 'occupied', tenant: 'CloudNine Retail', rent: '₹85,000', action: 'View' },
    { space: '3F-301', floor: '3rd Floor', area: '2,000', type: 'Warehouse', status: 'reserved', tenant: 'Greenfield Corp', rent: '₹90,000', action: 'Approve' },
    { space: '4F-401', floor: '4th Floor', area: '1,800', type: 'Office', status: 'available', tenant: '—', rent: '—', action: 'Allocate' },
    { space: '5F-501', floor: '5th Floor', area: '1,000', type: 'Office', status: 'maintenance', tenant: '—', rent: '—', action: 'Track repair' },
    { space: 'GF-01', floor: 'Ground Floor', area: '2,500', type: 'Retail', status: 'occupied', tenant: 'Nexus Technologies', rent: '₹1,25,000', action: 'View' },
    { space: 'GF-02', floor: 'Ground Floor', area: '900', type: 'Retail', status: 'available', tenant: '—', rent: '—', action: 'Allocate' },
    { space: '6F-601', floor: '6th Floor', area: '1,400', type: 'Office', status: 'occupied', tenant: 'DataSync Ltd', rent: '₹72,000', action: 'View' },
    { space: 'B1-01', floor: 'Basement', area: '3,000', type: 'Warehouse', status: 'blocked', tenant: '—', rent: '—', action: 'View' },
  ];

  getStatusClass(s: string): string {
    return ({ occupied: 'st-success', available: 'st-available', reserved: 'st-warning', maintenance: 'st-error', blocked: 'st-muted' } as any)[s] || '';
  }
}
