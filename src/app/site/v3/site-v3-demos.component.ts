import { ChangeDetectionStrategy, Component, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';

interface AgentDemo {
  key: string;
  name: string;
  brief: string;
  text: string;
  gradient: string;
  icon: string;
  iconBg: string;
  mockup: MockupCard[];
}

interface MockupCard {
  title: string;
  rows: { label: string; value: string; badge?: string; badgeColor?: string }[];
}

@Component({
  selector: 'site-v3-demos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './site-v3-demos.component.html'
})
export class SiteV3DemosComponent {
  readonly activeDemo = signal(0);
  readonly currentDemo = computed(() => this.agents[this.activeDemo()]);

  readonly trustLogos = [
    'Prestige Group', 'DLF', 'Brigade', 'Embassy',
    'Godrej Properties', 'Sobha', 'Mahindra Lifespace', 'L&T Realty',
    'Tata Housing', 'Puravankara', 'Salarpuria Sattva', 'RMZ Corp'
  ];

  readonly agents: AgentDemo[] = [
    {
      key: 'intake',
      name: 'Service intake agent',
      brief: 'Logs every request as a work order',
      text: 'Handle requests as they arrive, 24/7. The agent turns calls, emails and messages into prioritised work orders — no coordinator needed.',
      gradient: 'linear-gradient(135deg, #d4a574 0%, #c4956a 40%, #b08560 100%)',
      icon: 'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z',
      iconBg: '#e87c3e',
      mockup: [
        {
          title: 'Work order #27',
          rows: [
            { label: 'Title', value: 'Generator alarm and loss of main power' },
            { label: 'Status', value: 'Created', badge: 'Created', badgeColor: '#3b82f6' },
            { label: 'Requester', value: 'Dana Hughes' },
            { label: 'Urgency', value: 'Emergency', badge: 'Emergency', badgeColor: '#dc2626' },
            { label: 'Location', value: 'City Centre Mall · Level 2' },
            { label: 'Source', value: 'Phone call' }
          ]
        }
      ]
    },
    {
      key: 'dispatch',
      name: 'Service dispatch agent',
      brief: 'Matches every job by skill and SLA',
      text: 'Match every job to the right technician based on skill, distance and the SLA clock — so the first visit is the only visit.',
      gradient: 'linear-gradient(135deg, #4a6fa5 0%, #3d5f8f 40%, #2d4f7f 100%)',
      icon: 'M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085',
      iconBg: '#6366f1',
      mockup: [
        {
          title: 'Dispatch — WO #28',
          rows: [
            { label: 'Job', value: 'Chiller 2 high-pressure alarm' },
            { label: 'Assigned to', value: 'Ravi K. (HVAC Specialist)' },
            { label: 'Urgency', value: 'P1 — Critical', badge: 'P1', badgeColor: '#dc2626' },
            { label: 'SLA', value: '2 hrs remaining', badge: '2 hrs', badgeColor: '#f59e0b' },
            { label: 'Distance', value: '1.2 km away' },
            { label: 'Match score', value: '96%', badge: '96%', badgeColor: '#22c55e' }
          ]
        }
      ]
    },
    {
      key: 'compliance',
      name: 'Building compliance agent',
      brief: 'Checks certificates and audit findings',
      text: 'Stay ahead of audits as the agent checks vendor certificates, reads audit reports and flags gaps before deadlines slip.',
      gradient: 'linear-gradient(135deg, #8b9e6b 0%, #7a8d5d 40%, #6a7d50 100%)',
      icon: 'M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z',
      iconBg: '#16a34a',
      mockup: [
        {
          title: 'Buildings',
          rows: [
            { label: 'City Centre Mall', value: 'London, UK · 42,000 m²', badge: '6 apply', badgeColor: '#dc2626' },
            { label: 'Harbour Tower', value: 'Manchester, UK · 18,500 m²', badge: '6 apply', badgeColor: '#dc2626' },
            { label: 'Riverside Clinic', value: 'Leeds, UK · 6,200 m²', badge: '6 apply', badgeColor: '#dc2626' },
            { label: 'Bay Plaza', value: 'Dubai, UAE · 31,000 m²', badge: '5 apply', badgeColor: '#f59e0b' },
            { label: 'Northgate Offices', value: 'Bristol, UK · 2,400 m²', badge: '3 apply', badgeColor: '#22c55e' }
          ]
        },
        {
          title: 'City Centre Mall — Compliance',
          rows: [
            { label: 'Fire certificate', value: 'Fire Service · Annual', badge: 'Valid', badgeColor: '#22c55e' },
            { label: 'Fire alarm test', value: 'Fire Service · Weekly', badge: 'Valid', badgeColor: '#22c55e' },
            { label: 'Lift inspection', value: 'HSE · Bi-annual', badge: 'Due', badgeColor: '#f59e0b' },
            { label: 'Electrical cert', value: 'NICEIC · 5-year', badge: 'Valid', badgeColor: '#22c55e' }
          ]
        }
      ]
    },
    {
      key: 'invoice',
      name: 'Invoice processing agent',
      brief: 'Checks invoices before approval',
      text: 'Every invoice line is validated against the contract, the PO and the work done. Clean invoices pass; exceptions are flagged.',
      gradient: 'linear-gradient(135deg, #9b7cb8 0%, #8a6ba7 40%, #7a5b97 100%)',
      icon: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z',
      iconBg: '#a855f7',
      mockup: [
        {
          title: 'Invoice INV-2026-0891',
          rows: [
            { label: 'Vendor', value: 'SafeGuard Fire Systems' },
            { label: 'Amount', value: '₹2,46,800' },
            { label: 'PO match', value: 'Verified', badge: 'Verified', badgeColor: '#22c55e' },
            { label: 'Rate check', value: 'Within contract', badge: 'Pass', badgeColor: '#22c55e' },
            { label: 'Exceptions', value: '0 found', badge: '0', badgeColor: '#22c55e' },
            { label: 'Result', value: 'Auto-approved', badge: 'Approved', badgeColor: '#22c55e' }
          ]
        }
      ]
    },
    {
      key: 'alarm',
      name: 'Alarm and fault triage agent',
      brief: 'Filters alarm noise to real faults',
      text: 'BMS alarms are classified, deduplicated and routed. False positives are suppressed; real faults become work orders instantly.',
      gradient: 'linear-gradient(135deg, #7a8e8e 0%, #6a7e7e 40%, #5a6e6e 100%)',
      icon: 'M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z',
      iconBg: '#ef4444',
      mockup: [
        {
          title: 'Alarm triage — AHU-7',
          rows: [
            { label: 'Alarm', value: 'High supply air temperature', badge: 'Real fault', badgeColor: '#dc2626' },
            { label: 'Asset', value: 'AHU-7 · Tower Two' },
            { label: 'Similar alarms', value: '3 suppressed', badge: 'Suppressed', badgeColor: '#6b7280' },
            { label: 'Classification', value: 'Confirmed fault' },
            { label: 'Action', value: 'WO #73 created', badge: 'WO created', badgeColor: '#3b82f6' },
            { label: 'Priority', value: 'P2 — High', badge: 'P2', badgeColor: '#f59e0b' }
          ]
        }
      ]
    }
  ];

  selectAgent(index: number): void {
    this.activeDemo.set(index);
  }
}
