import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

type ReportTab = 'buildings' | 'companies' | 'leads' | 'payments' | 'quotations';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss'
})
export class ReportsComponent {
  activeTab = signal<ReportTab>('buildings');
  tabs: ReportTab[] = ['buildings', 'companies', 'leads', 'payments', 'quotations'];

  columns: Record<ReportTab, string[]> = {
    buildings: ['Room', 'Floor', 'Type', 'Area', 'Occupant', 'Rent / month', 'Lease End', 'Status'],
    companies: ['Company', 'Industry', 'Location', 'Employees', 'Payment', 'Renewal'],
    leads: ['ID', 'Company', 'Requirement', 'Building / Space', 'Assigned', 'Value', 'Timeline', 'Status'],
    payments: ['Payment ID', 'Tenant', 'Amount', 'Method', 'Status'],
    quotations: ['Quote #', 'Customer', 'Status', 'Value'],
  };

  buildingsData = [
    ['1F-101', '1st Floor', 'Office', '1,200 sq.ft', 'TechPark Solutions', '₹60,000', '15 Mar 2027', 'Occupied'],
    ['1F-102', '1st Floor', 'Office', '800 sq.ft', '—', '—', '—', 'Available'],
    ['2F-201', '2nd Floor', 'Retail', '1,500 sq.ft', 'CloudNine Retail', '₹85,000', '30 Jun 2027', 'Occupied'],
    ['GF-01', 'Ground Floor', 'Retail', '2,500 sq.ft', 'Nexus Technologies', '₹1,25,000', '20 Sep 2027', 'Occupied'],
    ['3F-301', '3rd Floor', 'Warehouse', '2,000 sq.ft', 'DataSync Ltd', '₹90,000', '10 Jan 2027', 'Occupied'],
  ];

  companiesData = [
    ['TechPark Solutions', 'IT Services', '1F, 2F', '45', 'On time', '15 Mar 2027'],
    ['CloudNine Retail', 'Retail', 'GF', '12', 'On time', '30 Jun 2027'],
    ['Nexus Technologies', 'Electronics', 'GF', '28', 'Overdue', '20 Sep 2027'],
    ['DataSync Ltd', 'IT Services', '3F', '18', 'On time', '10 Jan 2027'],
  ];

  leadsData = [
    ['LD-041', 'Greenfield Corp', '2,500 sq.ft Office', '—', 'Priya S.', '₹1,25,000', '—', 'Qualified'],
    ['LD-042', 'BrightLine Studios', '3,200 sq.ft Warehouse', '—', 'Priya S.', '₹1,60,000', '—', 'Requirement'],
    ['LD-043', 'DataSync Ltd', '1,200 sq.ft Office', '—', 'Unassigned', '₹62,000', '—', 'New'],
  ];

  paymentsData = [
    ['PAY-0085', 'TechPark Solutions', '₹2,45,000', 'Bank Transfer', 'Paid'],
    ['PAY-0086', 'CloudNine Retail', '₹85,000', 'UPI', 'Paid'],
    ['PAY-0087', 'Nexus Technologies', '₹1,25,000', '—', 'Overdue'],
  ];

  quotationsData = [
    ['QTN-0038', 'Greenfield Corp', 'Sent', '₹1,25,000/mo'],
    ['QTN-0039', 'Nexus Technologies', 'Negotiation', '₹95,000/mo'],
    ['QTN-0040', 'TechPark Solutions', 'Accepted', '₹2,50,000/mo'],
  ];

  get currentData(): string[][] {
    return (this as any)[this.activeTab() + 'Data'] || [];
  }
}
