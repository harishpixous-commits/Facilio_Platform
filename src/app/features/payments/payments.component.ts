import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-payments',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './payments.component.html',
  styleUrl: './payments.component.scss'
})
export class PaymentsComponent {
  kpiCards = [
    { label: 'Total Collected', value: '₹24,30,000', icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Pending', value: '₹6,40,000', icon: 'pi-clock', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'Overdue', value: '₹8,20,000', icon: 'pi-exclamation-triangle', iconBg: '#fef2f2', iconColor: '#dc2626' },
    { label: 'Due This Week', value: '₹4,80,000', icon: 'pi-calendar', iconBg: '#f0f4fb', iconColor: '#3a56bd' },
    { label: 'Partially Paid', value: '₹2,10,000', icon: 'pi-minus-circle', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'Collection Rate', value: '74%', icon: 'pi-chart-pie', iconBg: '#ecfdf5', iconColor: '#15803d' },
  ];

  reminders = [
    { text: 'Nexus Technologies — ₹2,45,000 overdue', action: 'Send reminder' },
    { text: 'Greenfield Corp — ₹1,80,000 overdue', action: 'Send reminder' },
  ];

  payments = [
    { paymentId: 'PAY-0085', tenant: 'TechPark Solutions', building: 'Building A · 1F', paymentFor: 'Monthly Rent', amount: '₹2,45,000', method: 'Bank Transfer', date: '15 Nov 2026', status: 'Paid', statusCls: 'st-success', action: 'View receipt' },
    { paymentId: 'PAY-0086', tenant: 'CloudNine Retail', building: 'Building A · GF', paymentFor: 'Monthly Rent', amount: '₹85,000', method: 'UPI', date: '18 Nov 2026', status: 'Paid', statusCls: 'st-success', action: 'View receipt' },
    { paymentId: 'PAY-0087', tenant: 'Nexus Technologies', building: 'Building A · GF', paymentFor: 'Monthly Rent', amount: '₹1,25,000', method: '—', date: '—', status: 'Overdue', statusCls: 'st-error', action: 'Send reminder' },
    { paymentId: 'PAY-0088', tenant: 'DataSync Ltd', building: 'Building A · 3F', paymentFor: 'Monthly Rent', amount: '₹90,000', method: '—', date: '—', status: 'Pending', statusCls: 'st-warning', action: 'Send reminder' },
    { paymentId: 'PAY-0089', tenant: 'Meridian Interiors', building: 'Building A · 5F', paymentFor: 'Monthly Rent', amount: '₹78,000', method: 'Cash', date: '20 Nov 2026', status: 'Partial', statusCls: 'st-warning', action: 'Collect balance' },
    { paymentId: 'PAY-0090', tenant: 'Greenfield Corp', building: 'Building A · 3F', paymentFor: 'Maintenance', amount: '₹15,000', method: '—', date: '—', status: 'Failed', statusCls: 'st-error', action: 'Retry payment' },
  ];
}
