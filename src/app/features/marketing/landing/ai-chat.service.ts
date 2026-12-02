import { Injectable } from '@angular/core';

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface Knowledge {
  match: RegExp;
  answer: string;
}

const KNOWLEDGE: Knowledge[] = [
  {
    match: /pric|cost|plan|tier/i,
    answer:
      'Facilio pricing is per square foot, billed yearly, with three tiers: Essential for core CMMS and ' +
      'facility operations, Advanced for connected buildings and energy, and Enterprise for multi-site ' +
      'portfolios with Atom AI. Book a demo and we will size it against your portfolio.'
  },
  {
    match: /cmms|maintenance|work order|asset/i,
    answer:
      'Connected CMMS covers planned and reactive maintenance: work orders, asset hierarchies, ' +
      'preventive schedules, technician dispatch and SLA tracking, all in one workspace with the ' +
      'Facilio AI agents that triage and assign requests.'
  },
  {
    match: /energy|sustainab|esg|carbon|utility/i,
    answer:
      'Connected Buildings connects meters, BMS and IoT sensors so you can see energy, water and ' +
      'emissions by building, catch anomalies, and run sustainability reporting from live data instead ' +
      'of spreadsheets.'
  },
  {
    match: /refrigerat|cold chain|retail|hvac|temperature/i,
    answer:
      'Connected Refrigeration monitors temperature, defrost cycles and alarms across retail cold chain ' +
      'equipment, escalates excursions to the right technician, and keeps compliance logs per store.'
  },
  {
    match: /atom|agent|ai|chatbot|automat/i,
    answer:
      'Atom AI Suite is the agent layer: AP processing, work-order triage, energy anomaly follow-up ' +
      'and portfolio Q&A. Agents act inside the same permissions as your team, and every action is ' +
      'logged in the audit trail.'
  },
  {
    match: /integrat|api|erp|sap|accounting|payment/i,
    answer:
      'Facilio integrates with ERP and accounting (SAP, Oracle, NetSuite, Tally), payment gateways, ' +
      'IoT/BMS protocols (BACnet, Modbus), SSO providers and collaboration tools. Integrations are ' +
      'configured per tenant in Settings, and the REST API is versioned under /api/v1.'
  },
  {
    match: /demo|contact|sales|trial/i,
    answer:
      'Book a demo and a facility specialist will walk your portfolio through CMMS, buildings, ' +
      'refrigeration and the Atom AI agents in about 30 minutes. You can also sign in to the console ' +
      'with the demo account to explore the product yourself.'
  },
  {
    match: /login|sign in|console|account/i,
    answer:
      'Use Sign in at the top right, or open /login and choose Demo account. The console opens on the ' +
      'dashboard with buildings, spaces, tenants, billing, maintenance and reports.'
  },
  {
    match: /security|privacy|soc|compliance|data/i,
    answer:
      'Facilio is SOC 2 Type II and ISO 27001 aligned: tenant data is isolated per organisation, ' +
      'access is role-based with a 150-key permission matrix, and every write action lands in the ' +
      'audit trail.'
  },
  {
    match: /space|occupan|lease|tenant|rent/i,
    answer:
      'Space and lease management covers occupancy, allocations, parking slots, lease terms, rent ' +
      'schedules, invoices and collections, with the general ledger posting every money movement.'
  }
];

const FALLBACK =
  'I can help with Facilio products (CMMS, Connected Buildings, Refrigeration, Atom AI), pricing, ' +
  'integrations and sign-in. Ask about any of those, or book a demo for a walkthrough.';

@Injectable({ providedIn: 'root' })
export class AiChatService {
  private history: ChatMessage[] = [];
  private readonly endpoint = '/api/v1/ai/ask';

  reset() {
    this.history = [];
  }

  async ask(question: string): Promise<string> {
    this.history.push({ role: 'user', text: question });
    const answer = (await this.fromApi(question)) ?? this.fromKnowledge(question);
    this.history.push({ role: 'assistant', text: answer });
    return answer;
  }

  /** Answers from the local knowledge base, so the panel works without a backend. */
  fromKnowledge(question: string): string {
    const hit = KNOWLEDGE.find(entry => entry.match.test(question));
    return hit?.answer ?? FALLBACK;
  }

  /** Uses the grounded API when it is available; never blocks the panel on failure. */
  private async fromApi(question: string): Promise<string | null> {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);

      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, module: 'marketing' }),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!response.ok) return null;

      const body = await response.json();
      return typeof body?.answer === 'string' && body.answer.trim() ? body.answer : null;
    } catch {
      return null;
    }
  }
}
