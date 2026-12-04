import { DOCUMENT, Injectable, inject } from '@angular/core';

/**
 * The home page's AI-agent animations and the day-to-night hero are compiled
 * modules from the facilio.com build (public/site-assets/agents/*.js, webpack
 * chunks that use GSAP). This service gives them the small webpack runtime they
 * expect, loads each chunk once, and mounts an animation into a host element.
 */

interface AgentAnimation {
  key: string;
  cls: string;
  file: string;
  module: number;
  mount: string;
  bg: string;
  bgMob: string;
  photo?: string;
  label: string;
}

interface Mounted {
  destroy?: () => void;
}

type WebpackModule = (this: unknown, module: { exports: Record<string, unknown> }, exports: unknown, require: unknown) => void;

const ASSETS = '/site-assets/agents/';
const IMAGES = '/site-assets/images/homepage-v2/agents/';
const CORE_FILES = ['4c6aaa8.js', 'b35bbe7.js', 'e6ef53b.js', 'bbffa70.js', '69122d7.js', '514fad1.js', '52c19c4.js', 'c9d3d0e.js'];
const GSAP_MODULE = 340;
const HERO = { file: 'a422ed8.js', module: 1513, mount: 'mountHeroDayNight' };

/** One entry per home page agent tab, in tab order (copy and links come from site settings). */
export const AGENT_ANIMATIONS: AgentAnimation[] = [
  {
    key: 'intake', cls: 'ial-host', file: '0396154.js', module: 1507, mount: 'mountIntakeAgent',
    bg: IMAGES + 'intake-bg.webp', bgMob: IMAGES + 'intake-bg.webp',
    label: 'Animation: a voice call, email or WhatsApp message reaches the Facilio Intake agent, which reads the caller’s words, finds the requester, site and fault, sets the priority and creates the work order, with no fields typed by staff.'
  },
  {
    key: 'dispatch', cls: 'dal-host', file: 'e5e3021.js', module: 1508, mount: 'mountDispatchAgent',
    bg: IMAGES + 'dispatch-bg.webp', bgMob: IMAGES + 'dispatch-bg-mob.webp',
    label: 'Animation: ticket #27 reaches the Facilio Dispatch agent, which matches the dispatch policy, filters technicians by skill and availability, scores them on rating, distance and cost, ranks three matches, assigns Ryan Mitchell and notifies him on WhatsApp.'
  },
  {
    key: 'vendor', cls: 'vca-host', file: 'e0606d9.js', module: 1514, mount: 'mountVendorAgent',
    bg: IMAGES + 'vendor-bg.webp', bgMob: IMAGES + 'vendor-bg-mob.webp', photo: IMAGES + 'vendor-issue.jpg',
    label: 'Animation: the Facilio Vendor coordination agent sends work order #34 to the vendor on WhatsApp. As the vendor accepts, shares their location, sends a photo of the fault, reports the fix and attaches the invoice, the agent checks each step and logs it on the work order timeline, then closes it.'
  },
  {
    key: 'invoice', cls: 'ica-host', file: 'e297ab9.js', module: 1510, mount: 'mountInvoiceAgent',
    bg: IMAGES + 'invoice-bg.webp', bgMob: IMAGES + 'invoice-bg-mob.webp',
    label: 'Animation: six vendor invoices are uploaded and the Facilio Invoice agent checks each one against its work order and the vendor’s rate card. Four are approved, one is rejected because the property address does not match, and one is sent to the property manager because the order reference is missing.'
  },
  {
    key: 'compliance', cls: 'cpa-host', file: '3519651.js', module: 1509, mount: 'mountComplianceAgent',
    bg: IMAGES + 'compliance-bg.webp', bgMob: IMAGES + 'compliance-bg-mob.webp',
    label: 'Animation: the Facilio Compliance agent works out which rules apply to each of five buildings, checks City Centre Mall’s six requirements, finds an expired cooling tower certificate and a partially answered fire alarm inspection at Harbour Tower and escalates them to the facility manager, then shows that three of five buildings are fully compliant.'
  },
  {
    key: 'procurement', cls: 'pra-host', file: 'd35bdde.js', module: 1515, mount: 'mountProcurementAgent',
    bg: IMAGES + 'procurement-bg.webp', bgMob: IMAGES + 'procurement-bg-mob.webp',
    label: 'Animation: an HVAC air filter falls below its minimum stock. The Facilio Procurement agent raises a purchase request, converts it to an RFQ and publishes it to three vendors, compares their quotes, awards the lowest total and creates the purchase order.'
  },
  {
    key: 'reporting', cls: 'rpa-host', file: 'b2b81ac.js', module: 1516, mount: 'mountReportingAgent',
    bg: IMAGES + 'reporting-bg.webp', bgMob: IMAGES + 'reporting-bg-mob.webp',
    label: 'Animation: a monthly report for the regional FM lead is requested in plain words and DOCX is picked from PDF, DOCX and PPT. The Facilio Reporting agent pulls work orders, SLA, assets, energy and vendor data, writes the report, re-checks every figure and corrects one, highlights that Harbour Tower drives most SLA breaches, schedules the report monthly and offers it as a DOCX download.'
  },
  {
    key: 'triage', cls: 'trg-host', file: '2c47c36.js', module: 1517, mount: 'mountTriageAgent',
    bg: IMAGES + 'triage-bg.webp', bgMob: IMAGES + 'triage-bg-mob.webp',
    label: 'Animation: 48 alarms arrive at City Centre Mall in ten minutes. The Facilio Triage agent folds the repeats into six issues, auto closes a chiller alarm that returned to normal, holds three alarms that are below their alert rules, and turns the one real fault, a stuck AHU-3 cooling coil valve, into work order #72 for the HVAC team.'
  }
];

@Injectable({ providedIn: 'root' })
export class AgentAnimationsService {
  private readonly document = inject(DOCUMENT);
  private readonly modules: Record<string, WebpackModule> = {};
  private readonly cache: Record<string, { exports: Record<string, unknown> }> = {};
  private readonly files = new Map<string, Promise<void>>();
  private core?: Promise<void>;

  /** Mounts the day-to-night hero; resolves to a cleanup function. */
  async mountHero(hero: HTMLElement): Promise<() => void> {
    try {
      await this.coreReady();
      await this.load(HERO.file);
      const gsap = (this.require(GSAP_MODULE) as { gsap: unknown }).gsap;
      const mount = this.require(HERO.module)[HERO.mount] as ((host: HTMLElement, gsap: unknown) => Mounted) | undefined;
      const animation = mount?.(hero, gsap);
      return () => destroy(animation);
    } catch (error) {
      console.warn('hero animation:', (error as Error).message);
      return () => undefined;
    }
  }

  /** Mounts agent animation `index` into `preview`; resolves to a cleanup function. */
  async mountAgent(preview: HTMLElement, index: number): Promise<() => void> {
    const agent = AGENT_ANIMATIONS[index];
    if (!agent) return () => undefined;
    const host = this.document.createElement('div');
    host.className = agent.cls;
    host.setAttribute('data-fill', '');
    host.setAttribute('role', 'img');
    host.setAttribute('aria-label', agent.label);
    preview.appendChild(host);

    try {
      await this.coreReady();
      await this.load(agent.file);
      if (!host.isConnected) return () => undefined;
      const gsap = (this.require(GSAP_MODULE) as { gsap: unknown }).gsap;
      const mount = this.require(agent.module)[agent.mount] as
        | ((host: HTMLElement, gsap: unknown, options: object) => Mounted)
        | undefined;
      if (!mount) throw new Error(`no ${agent.mount}`);
      const animation = mount(host, gsap, { bg: agent.bg, bgMob: agent.bgMob, photo: agent.photo, label: agent.label });
      preview.classList.add('has-agent-anim');
      return () => {
        destroy(animation);
        host.remove();
      };
    } catch (error) {
      console.warn('agent animation:', (error as Error).message);
      return () => host.remove();
    }
  }

  // ── Minimal webpack runtime for the facilio.com chunks ───────────────────

  private coreReady(): Promise<void> {
    if (!this.core) {
      this.installShim();
      this.core = CORE_FILES.reduce<Promise<void>>((chain, file) => chain.then(() => this.load(file)), Promise.resolve());
    }
    return this.core;
  }

  private installShim() {
    const register = (arg: [unknown, Record<string, WebpackModule> | WebpackModule[]]) => {
      const definitions = arg?.[1];
      if (!definitions) return;
      if (Array.isArray(definitions)) {
        definitions.forEach((fn, i) => {
          if (fn) this.modules[i] = fn;
        });
      } else {
        Object.keys(definitions).forEach(id => (this.modules[id] = definitions[id]));
      }
    };
    (window as unknown as { webpackJsonp: unknown }).webpackJsonp = { push: register };
  }

  private require(id: number | string): Record<string, unknown> {
    const key = String(id);
    if (this.cache[key]) return this.cache[key].exports;
    const factory = this.modules[key];
    if (!factory) throw new Error(`missing module ${key}`);
    const module = { i: key, l: false, exports: {} as Record<string, unknown> };
    this.cache[key] = module;
    factory.call(module.exports, module, module.exports, this.requireFn);
    module.l = true;
    return module.exports;
  }

  private readonly requireFn = Object.assign((id: number | string) => this.require(id), {
    r: (exports: object) => {
      if (typeof Symbol !== 'undefined' && Symbol.toStringTag) {
        Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
      }
      Object.defineProperty(exports, '__esModule', { value: true });
    },
    d: (exports: object, name: string, getter: () => unknown) => {
      if (!Object.prototype.hasOwnProperty.call(exports, name)) {
        Object.defineProperty(exports, name, { enumerable: true, get: getter });
      }
    },
    n: (module: { __esModule?: boolean; default?: unknown }) => {
      const getter = module && module.__esModule ? () => module.default : () => module;
      Object.defineProperty(getter, 'a', { enumerable: true, get: getter });
      return getter;
    },
    o: (object: object, property: string) => Object.prototype.hasOwnProperty.call(object, property),
    e: () => Promise.resolve(),
    p: '/'
  });

  private load(file: string): Promise<void> {
    let pending = this.files.get(file);
    if (!pending) {
      pending = new Promise<void>((resolve, reject) => {
        const script = this.document.createElement('script');
        script.src = ASSETS + file;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => {
          this.files.delete(file);
          reject(new Error(`could not load ${file}`));
        };
        this.document.head.appendChild(script);
      });
      this.files.set(file, pending);
    }
    return pending;
  }
}

function destroy(animation: Mounted | undefined | null) {
  try {
    animation?.destroy?.();
  } catch {
    /* animation already gone */
  }
}
