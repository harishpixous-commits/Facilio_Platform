import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-parking',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './parking.component.html',
  styleUrl: './parking.component.scss'
})
export class ParkingComponent {
  viewMode = signal<'list' | 'layout'>('list');

  kpiCards = [
    { label: 'Total Slots', value: '240', sub: 'across all levels', icon: 'pi-car', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Requested', value: '12', sub: '2W: 5 · 4W: 7', icon: 'pi-send', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'Available', value: '45', sub: '2W: 20 · 4W: 25', icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Occupied', value: '183', sub: '2W: 55 · 4W: 128', icon: 'pi-lock', iconBg: '#f0f4fb', iconColor: '#3a56bd' },
    { label: 'Payment Due', value: '₹3,40,000', sub: '18 slots', icon: 'pi-indian-rupee', iconBg: '#fef2f2', iconColor: '#dc2626' },
    { label: 'Occupancy', value: '76%', icon: 'pi-chart-pie', iconBg: '#ecfdf5', iconColor: '#15803d' },
  ];

  slots = [
    { zoneId: 'G-A01', level: 'Ground', vehicleType: '4 Wheeler', slotNo: 'A-01', status: 'occupied', allocatedTo: 'TechPark Solutions', allocatedDate: '15 Jan 2026', pricing: '₹2,500/mo', action: 'View' },
    { zoneId: 'G-A02', level: 'Ground', vehicleType: '4 Wheeler', slotNo: 'A-02', status: 'available', allocatedTo: '—', allocatedDate: '—', pricing: '₹2,500/mo', action: 'Allocate' },
    { zoneId: 'B1-C10', level: 'B1', vehicleType: '2 Wheeler', slotNo: 'C-10', status: 'occupied', allocatedTo: 'CloudNine Retail', allocatedDate: '20 Mar 2026', pricing: '₹800/mo', action: 'View' },
    { zoneId: 'B1-C11', level: 'B1', vehicleType: '2 Wheeler', slotNo: 'C-11', status: 'reserved', allocatedTo: 'Greenfield Corp', allocatedDate: '—', pricing: '₹800/mo', action: 'Approve' },
    { zoneId: 'B2-D05', level: 'B2', vehicleType: '4 Wheeler EV', slotNo: 'D-05', status: 'occupied', allocatedTo: 'DataSync Ltd', allocatedDate: '10 Jun 2026', pricing: '₹3,500/mo', action: 'View' },
    { zoneId: 'G-B03', level: 'Ground', vehicleType: '4 Wheeler VIP', slotNo: 'B-03', status: 'available', allocatedTo: '—', allocatedDate: '—', pricing: '₹5,000/mo', action: 'Allocate' },
    { zoneId: 'B1-C15', level: 'B1', vehicleType: '2 Wheeler', slotNo: 'C-15', status: 'maintenance', allocatedTo: '—', allocatedDate: '—', pricing: '₹800/mo', action: 'View' },
    { zoneId: 'B2-D10', level: 'B2', vehicleType: '4 Wheeler', slotNo: 'D-10', status: 'blocked', allocatedTo: '—', allocatedDate: '—', pricing: '—', action: 'View' },
  ];

  getStatusClass(s: string): string {
    return ({ occupied: 'st-success', available: 'st-available', reserved: 'st-warning', maintenance: 'st-error', blocked: 'st-muted' } as any)[s] || '';
  }
}
