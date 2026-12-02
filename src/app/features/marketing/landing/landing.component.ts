import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SiteChromeComponent } from '../shared/site-chrome.component';
import { RevealDirective } from '../shared/reveal.directive';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterModule, SiteChromeComponent, RevealDirective],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss'
})
export class LandingComponent {
  stats = [
    { value: '1B+', label: 'sq.ft managed across the world' },
    { value: '78%', label: 'average occupancy in managed portfolios' },
    { value: '24/7', label: 'agent coverage for work orders and collections' }
  ];

  quotes = [
    { quote: 'We closed the month in two days instead of nine. The ledger and the collections queue finally agree.', name: 'Head of Finance', org: 'Commercial portfolio · 2.1M sq.ft' },
    { quote: 'The agent triages tenant requests before my team sees them. Our SLA went from 71% to 96%.', name: 'Facilities Director', org: 'Hospital campus · 640k sq.ft' },
    { quote: 'Temperature excursions now open with photo evidence attached. Audit season stopped being a scramble.', name: 'Operations Lead', org: 'Cold chain · 96 stores' },
    { quote: 'One platform for rent, service income and maintenance cost means the trial balance just balances.', name: 'Managing Director', org: 'Industrial group · 22 sites' }
  ];

  products = [
    {
      title: 'Connected CMMS',
      text: 'Work orders, asset hierarchies, preventive schedules and SLA tracking for every site.',
      image: 'assets/marketing/cmms-dashboard.jpg',
      link: '/platform/cmms'
    },
    {
      title: 'Connected Buildings',
      text: 'Meters, BMS and IoT sensors in one workspace, with energy and emissions analytics.',
      image: 'assets/marketing/energy-insights.jpg',
      link: '/platform/buildings'
    }
  ];
}
