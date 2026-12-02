import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

interface PipelineStage { label: string; count: number; value: string; }
interface Lead { customer: string; requirement: string; stage: string; stageClass: string; valuePerMonth: string; owner: string; lastActivity: string; action: string; }

@Component({
  selector: 'app-business-hub',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './business-hub.component.html',
  styleUrl: './business-hub.component.scss'
})
export class BusinessHubComponent {
  activeTab = signal<'attention' | 'performance' | 'communication'>('attention');
  stageFilter = signal('all');
  ownerFilter = signal('all');

  kpiCards = [
    { label: 'New Leads', value: '12', icon: 'pi-user-plus', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Qualified Leads', value: '8', icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Awaiting Reply', value: '5', icon: 'pi-clock', iconBg: '#fff8e8', iconColor: '#a27d17' },
    { label: 'Negotiations', value: '3', icon: 'pi-comments', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    { label: 'Converted', value: '15', icon: 'pi-star', iconBg: '#ecfdf5', iconColor: '#15803d' },
    { label: 'Profit', value: '₹24,50,000', icon: 'pi-indian-rupee', iconBg: '#f0fdf4', iconColor: '#15803d' },
    { label: 'Pipeline Value', value: '₹85,20,000', icon: 'pi-chart-line', iconBg: '#eff6ff', iconColor: '#0e3aab' },
  ];

  pipelineStages: PipelineStage[] = [
    { label: 'New', count: 12, value: '₹18L' },
    { label: 'Contacted', count: 8, value: '₹14L' },
    { label: 'Qualified', count: 6, value: '₹22L' },
    { label: 'Requirement', count: 4, value: '₹15L' },
    { label: 'Quotation Sent', count: 3, value: '₹12L' },
    { label: 'Negotiation', count: 3, value: '₹10L' },
    { label: 'Won', count: 15, value: '₹85L' },
    { label: 'Lost', count: 5, value: '₹8L' },
  ];

  leads: Lead[] = [
    { customer: 'Greenfield Corp', requirement: '2,500 sq.ft Office', stage: 'Qualified', stageClass: 'status-info', valuePerMonth: '₹1,25,000', owner: 'Priya S.', lastActivity: 'Today', action: 'Send Quotation' },
    { customer: 'Nexus Technologies', requirement: '1,800 sq.ft Retail', stage: 'Negotiation', stageClass: 'status-warning', valuePerMonth: '₹95,000', owner: 'Rahul M.', lastActivity: 'Yesterday', action: 'Follow up' },
    { customer: 'BrightLine Studios', requirement: '3,200 sq.ft Warehouse', stage: 'Requirement', stageClass: 'status-info', valuePerMonth: '₹1,60,000', owner: 'Priya S.', lastActivity: '2 days ago', action: 'Review' },
    { customer: 'DataSync Ltd', requirement: '1,200 sq.ft Office', stage: 'New', stageClass: 'status-new', valuePerMonth: '₹62,000', owner: 'Unassigned', lastActivity: '3 days ago', action: 'Review' },
    { customer: 'CloudNine Retail', requirement: '900 sq.ft Retail', stage: 'Contacted', stageClass: 'status-info', valuePerMonth: '₹48,000', owner: 'Rahul M.', lastActivity: 'Today', action: 'Follow up' },
    { customer: 'TechPark Solutions', requirement: '5,000 sq.ft Office', stage: 'Quotation Sent', stageClass: 'status-sent', valuePerMonth: '₹2,50,000', owner: 'Priya S.', lastActivity: '1 day ago', action: 'Allocate' },
    { customer: 'Meridian Interiors', requirement: '1,500 sq.ft Retail', stage: 'Won', stageClass: 'status-success', valuePerMonth: '₹78,000', owner: 'Rahul M.', lastActivity: '5 days ago', action: 'Allocate' },
    { customer: 'Pinnacle Corp', requirement: '2,000 sq.ft Office', stage: 'Lost', stageClass: 'status-error', valuePerMonth: '₹1,10,000', owner: 'Priya S.', lastActivity: '1 week ago', action: 'Review' },
  ];

  attentionItems = [
    { text: '5 leads without reply over 10 days', action: 'Follow up', icon: 'pi-clock', iconClass: 'att-red' },
    { text: '3 quotations awaiting tenant reply', action: 'Remind', icon: 'pi-file', iconClass: 'att-amber' },
    { text: '2 leads ready for quotation', action: 'Send Quotation', icon: 'pi-send', iconClass: 'att-blue' },
    { text: '1 quotation accepted — ready to allocate', action: 'Allocate', icon: 'pi-check-circle', iconClass: 'att-green' },
  ];
}
