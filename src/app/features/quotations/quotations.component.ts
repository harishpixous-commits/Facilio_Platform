import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-quotations',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './quotations.component.html',
  styleUrl: './quotations.component.scss'
})
export class QuotationsComponent {
  stageFilter = signal('all');

  kpiCards = [
    { label: 'Total Quotations', value: '42', icon: 'pi-file', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Total Value', value: '₹1,24,00,000', icon: 'pi-indian-rupee', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Negotiations', value: '6', icon: 'pi-comments', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'Ready for Customer', value: '4', icon: 'pi-send', iconBg: '#f0f4fb', iconColor: '#3a56bd' },
    { label: 'Customer Asked', value: '3', icon: 'pi-question-circle', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'Follow-up Due', value: '5', icon: 'pi-clock', iconBg: '#fef2f2', iconColor: '#dc2626' },
    { label: 'Conversion', value: '36%', icon: 'pi-chart-pie', iconBg: '#ecfdf5', iconColor: '#15803d' },
  ];

  pipelineStages = [
    { label: 'Requested', count: 8, value: '₹22L' },
    { label: 'Draft', count: 5, value: '₹14L' },
    { label: 'Sent', count: 7, value: '₹28L' },
    { label: 'Viewed', count: 4, value: '₹18L' },
    { label: 'Negotiation', count: 6, value: '₹24L' },
    { label: 'Ready', count: 4, value: '₹16L' },
    { label: 'Accepted', count: 15, value: '₹85L' },
    { label: 'Rejected', count: 2, value: '₹4L' },
    { label: 'Expired', count: 1, value: '₹2L' },
  ];

  quotations = [
    { customer: 'Greenfield Corp', requirement: '2,500 sq.ft Office', stage: 'Sent', stageClass: 'st-info', value: '₹1,25,000/mo', owner: 'Priya S.', lastActivity: 'Today', action: 'Follow up' },
    { customer: 'Nexus Technologies', requirement: '1,800 sq.ft Retail', stage: 'Negotiation', stageClass: 'st-warning', value: '₹95,000/mo', owner: 'Rahul M.', lastActivity: 'Yesterday', action: 'Review' },
    { customer: 'TechPark Solutions', requirement: '5,000 sq.ft Office', stage: 'Accepted', stageClass: 'st-success', value: '₹2,50,000/mo', owner: 'Priya S.', lastActivity: '2 days ago', action: 'Allocate' },
    { customer: 'CloudNine Retail', requirement: '900 sq.ft Retail', stage: 'Draft', stageClass: 'st-muted', value: '₹48,000/mo', owner: 'Rahul M.', lastActivity: 'Today', action: 'Send quotation' },
    { customer: 'DataSync Ltd', requirement: '1,200 sq.ft Office', stage: 'Requested', stageClass: 'st-info', value: '₹62,000/mo', owner: 'Unassigned', lastActivity: '3 days ago', action: 'Review' },
    { customer: 'Meridian Interiors', requirement: '1,500 sq.ft Retail', stage: 'Viewed', stageClass: 'st-info', value: '₹78,000/mo', owner: 'Priya S.', lastActivity: '1 day ago', action: 'Remind sales' },
    { customer: 'BrightLine Studios', requirement: '3,200 sq.ft Warehouse', stage: 'Expired', stageClass: 'st-muted', value: '₹1,60,000/mo', owner: 'Rahul M.', lastActivity: '30 days ago', action: 'Escalate' },
  ];
}
