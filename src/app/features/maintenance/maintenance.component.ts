import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-maintenance',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './maintenance.component.html',
  styleUrl: './maintenance.component.scss'
})
export class MaintenanceComponent {
  activeTab = signal<'physical' | 'preventive'>('physical');

  kpiCards = [
    { label: 'Total Assets', value: '124', sub: 'across 3 buildings', icon: 'pi-box', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Maintenance Due', value: '8', sub: 'this week', icon: 'pi-calendar', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'In Progress', value: '5', sub: 'high priority: 2', icon: 'pi-spin pi-spinner', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Overdue', value: '3', sub: 'est. cost: ₹45,000', icon: 'pi-exclamation-triangle', iconBg: '#fef2f2', iconColor: '#dc2626' },
    { label: 'Under AMC', value: '18', sub: 'assets covered', icon: 'pi-shield', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Completed', value: '42', sub: 'this month', icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
  ];

  attentionItems = [
    { text: '2 tasks overdue — Lift maintenance (Building A)', action: 'Assign', icon: 'pi-exclamation-triangle', cls: 'att-red' },
    { text: '1 task awaiting approval — Generator repair ₹65,000', action: 'Review approval', icon: 'pi-clock', cls: 'att-amber' },
    { text: 'No update for 3 days — HVAC inspection (Floor 5)', action: 'Request update', icon: 'pi-clock', cls: 'att-amber' },
    { text: 'Preventive due tomorrow — Fire extinguisher check', action: 'Schedule', icon: 'pi-calendar', cls: 'att-blue' },
  ];

  tasks = [
    { asset: 'Lift #2', id: 'MNT-089', building: 'Building A, Floor 3', type: 'Repair', priority: 'High', priorityCls: 'priority-high', assignee: 'Suresh K.', status: 'In Progress', statusCls: 'st-progress', dueDate: '3 Dec 2026', action: 'Complete' },
    { asset: 'Generator', id: 'MNT-090', building: 'Building A, Basement', type: 'Repair', priority: 'Critical', priorityCls: 'priority-critical', assignee: 'Vendor: PowerGen', status: 'Awaiting Approval', statusCls: 'st-pending', dueDate: '5 Dec 2026', action: 'Approve' },
    { asset: 'HVAC Unit 5F', id: 'MNT-091', building: 'Building A, Floor 5', type: 'Inspection', priority: 'Medium', priorityCls: 'priority-medium', assignee: 'Rajesh M.', status: 'Overdue', statusCls: 'st-overdue', dueDate: '28 Nov 2026', action: 'Assign' },
    { asset: 'Fire Extinguisher', id: 'MNT-092', building: 'All Floors', type: 'Preventive', priority: 'Low', priorityCls: 'priority-low', assignee: 'Suresh K.', status: 'Scheduled', statusCls: 'st-scheduled', dueDate: '4 Dec 2026', action: 'Start' },
    { asset: 'Water Pump', id: 'MNT-093', building: 'Building A, Basement', type: 'AMC Service', priority: 'Medium', priorityCls: 'priority-medium', assignee: 'Vendor: AquaTech', status: 'Completed', statusCls: 'st-completed', dueDate: '1 Dec 2026', action: 'View' },
    { asset: 'Access Control', id: 'MNT-094', building: 'Building A, GF', type: 'Repair', priority: 'High', priorityCls: 'priority-high', assignee: 'Unassigned', status: 'In Progress', statusCls: 'st-progress', dueDate: '6 Dec 2026', action: 'Assign' },
    { asset: 'CCTV Camera 3F', id: 'MNT-095', building: 'Building A, Floor 3', type: 'Cleaning', priority: 'Low', priorityCls: 'priority-low', assignee: 'Rajesh M.', status: 'Scheduled', statusCls: 'st-scheduled', dueDate: '7 Dec 2026', action: 'Start' },
  ];
}
