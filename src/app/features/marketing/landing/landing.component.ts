import { Component, signal } from '@angular/core';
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
  heroDay = signal(false);

  logos = [
    'berkeley', 'bgre', 'breck', 'britishland', 'cbre', 'cfs', 'charterhall',
    'cushmanandwakefield', 'dalkia', 'deyaar', 'dubaiholding', 'dubaiworldtradecentre',
    'engiecofelyservices', 'fortes', 'hellofresh', 'houchens', 'investa', 'kingkullen',
    'kitopi', 'lunds-byerlys', 'musanadah', 'purdueuniversityfortwayne',
    'tjregionalhealth', 'woodmans'
  ];

  suites = [
    {
      eyebrow: 'Atom Suite of AI Agents',
      title: 'Scale portfolio value without the operational chaos',
      text: 'Agents absorb intake, dispatch, vendor follow-up and invoice checks, so every new site runs as smoothly as the first.',
      image: 'assets/facilio/images/homepage-2026/products/cmms.webp',
      link: '/platform/atom'
    },
    {
      eyebrow: 'Connected Facilities Software',
      title: 'Lower opex, stronger asset value',
      text: 'Maintenance, asset and energy data on one platform, so opex falls, capex is planned and risk is visible early.',
      image: 'assets/facilio/images/homepage-2026/products/buildings.webp',
      link: '/platform/cmms'
    },
    {
      eyebrow: 'Facilio Platform',
      title: 'Built for facilities management',
      text: 'Your facilities platform, now powering agents with building intelligence, governed actions, MCP connectivity and Facilio Build.',
      image: 'assets/facilio/images/homepage-2026/products/refrigeration.webp',
      link: '/platform/atom'
    }
  ];

  agents = [
    {
      icon: 'assets/facilio/images/navbar/v2/mod-workorder.svg',
      name: 'Service intake agent',
      text: 'Turns calls, emails and messages into prioritised work orders, 24/7.'
    },
    {
      icon: 'assets/facilio/images/navbar/v2/mod-service.svg',
      name: 'Service dispatch agent',
      text: 'Matches the right technician to the right job before the SLA clock runs out.'
    },
    {
      icon: 'assets/facilio/images/navbar/v2/mod-vendor.svg',
      name: 'Vendor coordination agent',
      text: 'Chases quotes, confirmations and completion evidence across every contractor.'
    },
    {
      icon: 'assets/facilio/images/navbar/v2/module-finance.svg',
      name: 'Invoice processing agent',
      text: 'Checks scope, rate and approval before an invoice reaches accounts payable.'
    },
    {
      icon: 'assets/facilio/images/navbar/v2/module-compliance.svg',
      name: 'Building compliance agent',
      text: 'Turns audit findings into scheduled, evidenced work orders.'
    },
    {
      icon: 'assets/facilio/images/navbar/v2/mod-inventory.svg',
      name: 'Procurement & sourcing agent',
      text: 'Raises requisitions, compares suppliers and tracks delivery to the store.'
    }
  ];

  mcpApps = [
    { name: 'ChatGPT', logo: 'assets/facilio/images/homepage-2026/mcp/chatgpt.svg' },
    { name: 'Claude', logo: 'assets/facilio/images/homepage-2026/mcp/claude.svg' },
    { name: 'Copilot', logo: 'assets/facilio/images/homepage-2026/mcp/copilot.svg' },
    { name: 'Cursor', logo: 'assets/facilio/images/homepage-2026/mcp/cursor.svg' },
    { name: 'Gemini', logo: 'assets/facilio/images/homepage-2026/mcp/gemini.svg' },
    { name: 'Facilio Agents', logo: 'assets/facilio/images/homepage-2026/mcp/facilio-agents.svg' }
  ];

  results = [
    {
      image: 'assets/facilio/images/homepage-2026/results/after-helpdesk.webp',
      title: 'Helpdesk intake, handled',
      text: 'Requests land as prioritised work orders with the site, asset and tenant already filled in.'
    },
    {
      image: 'assets/facilio/images/homepage-2026/results/after-invoice.webp',
      title: 'Invoices, validated before payment',
      text: 'Scope, rate and approval are checked against the work order, so only correct invoices reach finance.'
    }
  ];

  security = [
    'Agents work within your rules: every action is scoped, logged and reversible.',
    'Works with the systems you already run: BMS, meters, ERP and identity providers.'
  ];

  faqs = [
    {
      q: 'What is Facilio?',
      a: 'Facilio is a facilities management platform that pairs a unified FM software suite with a suite of AI agents, so maintenance, energy, refrigeration and finance run on one data model.'
    },
    {
      q: 'How do the AI agents fit a real FM team?',
      a: 'Agents take on the coordination work — intake, dispatch, vendor follow-up, invoice checks and compliance follow-through — inside the workflows your team already uses.'
    },
    {
      q: 'Can we start with one site and expand later?',
      a: 'Yes. Portfolios start on a single building and add sites, modules and agents as the operating model settles.'
    },
    {
      q: 'Which systems does the platform connect to?',
      a: 'BMS and IoT gateways, meters, ERPs and identity providers, with MCP connectivity for the AI assistants your teams already use.'
    },
    {
      q: 'How is pricing worked out?',
      a: 'Plans are priced per square foot, billed annually. Every plan includes the core FM suite; the agentic layer is included without a separate AI bill.'
    }
  ];

  openFaq = signal(0);

  toggleFaq(index: number) {
    this.openFaq.set(this.openFaq() === index ? -1 : index);
  }

  toggleHero() {
    this.heroDay.set(!this.heroDay());
  }
}
