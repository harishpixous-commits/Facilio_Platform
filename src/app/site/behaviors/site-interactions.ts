import { SiteAgent } from '../data/site.models';
import { AgentAnimationsService } from './agent-animations.service';

export interface InteractionContext {
  agents: SiteAgent[];
  animations: AgentAnimationsService;
  navigate: (url: string) => void;
}

/**
 * Behaviour for the website page bodies, which arrive as server-rendered HTML
 * from facilio.com: FAQ and footer accordions, the results rail, scroll
 * reveals, muted autoplay videos, the Facilio AI suite explorer, product cards, the
 * hero and the AI-agent tabs. Returns a function that removes every listener,
 * observer and animation, called before the next page renders.
 */
export function attachSiteInteractions(root: HTMLElement, context: InteractionContext): () => void {
  const abort = new AbortController();
  const listen = <K extends keyof HTMLElementEventMap>(
    target: EventTarget,
    type: K | string,
    handler: (event: Event) => void,
    options: AddEventListenerOptions = {}
  ) => target.addEventListener(type, handler, { ...options, signal: abort.signal });
  const cleanups: (() => void)[] = [];
  const all = <T extends Element = HTMLElement>(selector: string, scope: ParentNode = root) =>
    Array.from(scope.querySelectorAll<T>(selector));
  const supportsObserver = 'IntersectionObserver' in window;

  // ── Lazy images: pages captured with data-src / data-srcset get their real files ──
  all<HTMLImageElement | HTMLSourceElement>('img[data-src], img[data-srcset], source[data-srcset]').forEach(image => {
    const src = image.getAttribute('data-src');
    const srcset = image.getAttribute('data-srcset');
    if (src && (!image.getAttribute('src') || image.getAttribute('src')!.startsWith('data:'))) image.setAttribute('src', src);
    if (srcset && !image.getAttribute('srcset')) image.setAttribute('srcset', srcset);
    image.classList.remove('lazyload');
    image.classList.add('lazyloaded');
  });

  // ── Hero: state classes the site applies from JavaScript, plus the day/night animation ──
  const hero = root.querySelector<HTMLElement>('.hdn-hero');
  if (hero) {
    hero.classList.add('hdn', 'is-ready');
    const fit = () => {
      hero.classList.toggle('is-mob', window.innerWidth < 1024);
      hero.classList.toggle('is-desk', window.innerWidth >= 1024);
    };
    fit();
    listen(window, 'resize', fit, { passive: true });
    let stopHero: (() => void) | null = null;
    let cancelled = false;
    context.animations.mountHero(hero).then(stop => (cancelled ? stop() : (stopHero = stop)));
    cleanups.push(() => {
      cancelled = true;
      stopHero?.();
    });
  }

  // ── Accordions: FAQ, product expanders, footer groups ──
  all('.fc-accordion-summary, .hp26-faq__q, .hp26-faq__item > button, .hp26-pex__trigger').forEach(button => {
    listen(button, 'click', () => {
      const item = button.closest('.fc-accordion-item, .hp26-faq__item, .hp26-pex__item') ?? button.parentElement;
      if (!item) return;
      const panel = item.querySelector<HTMLElement>('.fc-accordion-panel, .hp26-faq__a, .hp26-pex__panel');
      const open = item.classList.toggle('is-open');
      if (panel) panel.style.display = open ? 'block' : 'none';
      if (button.hasAttribute('aria-expanded')) button.setAttribute('aria-expanded', String(open));
    });
  });

  // ── Results rail: arrows and dots ──
  all('.hp26-rs').forEach(section => {
    const cards = all('.hp26-rs__card', section);
    if (!cards.length) return;
    const dots = all('.hp26-rs__dot', section);
    const arrows = all('.hp26-rs__arrows button, .hp26-rs__arrow', section);
    const slot = cards[0].parentElement as HTMLElement;
    const step = () => {
      const style = getComputedStyle(slot);
      const gap = parseFloat(style.columnGap || style.gap || '0') || 0;
      return cards[0].getBoundingClientRect().width + gap;
    };
    arrows.forEach((arrow, i) =>
      listen(arrow, 'click', () => slot.scrollBy({ left: (i === 0 ? -1 : 1) * step(), behavior: 'smooth' }))
    );
    dots.forEach((dot, i) =>
      listen(dot, 'click', () => {
        dots.forEach(other => other.classList.remove('is-active'));
        dot.classList.add('is-active');
        slot.scrollTo({ left: i * step(), behavior: 'smooth' });
      })
    );
  });

  // ── Scroll reveals ──
  if (supportsObserver) {
    const reveal = new IntersectionObserver(
      entries =>
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('site-in');
          entry.target.classList.remove('is-off');
          reveal.unobserve(entry.target);
        }),
      { threshold: 0.12, rootMargin: '0px 0px -60px 0px' }
    );
    all('.hp26-rs, .hp26-sec, .hp26-cta, .hp26-mcp, .hp26-tst, .hp26-pex').forEach(element => reveal.observe(element));
    cleanups.push(() => reveal.disconnect());
  } else {
    all('.hp26-rs, .hp26-sec, .hp26-cta, .hp26-mcp, .hp26-tst, .hp26-pex').forEach(element =>
      element.classList.add('site-in')
    );
  }

  // ── Videos: muted, inline, looping, playing while on screen ──
  const videoObserver = supportsObserver
    ? new IntersectionObserver(
        entries =>
          entries.forEach(entry => {
            const video = entry.target as HTMLVideoElement;
            if (entry.isIntersecting) play(video);
            else video.pause();
          }),
        { threshold: 0.15 }
      )
    : null;
  all<HTMLVideoElement>('video').forEach(video => {
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    if (video.hasAttribute('data-lazy-video')) {
      video.setAttribute('preload', 'auto');
      video.setAttribute('autoplay', '');
      video.setAttribute('loop', '');
    }
    if (videoObserver) videoObserver.observe(video);
    else play(video);
    const card = video.closest('.hp26-tst__card, .hp26-rs__card, [class*=case]');
    if (card) {
      listen(card, 'mouseenter', () => play(video));
      listen(card, 'mouseleave', () => video.pause());
    }
  });
  if (videoObserver) cleanups.push(() => videoObserver.disconnect());

  // ── Facilio AI suite explorer: light the isometric layer for the open item ──
  const pexBody = root.querySelector<HTMLElement>('.hp26-pex__body');
  if (pexBody) {
    const items = all('.hp26-pex__item', pexBody);
    const layers = all('.hp26-pex__layer', pexBody);
    const chipsets = all('.hp26-pex__chipset', pexBody);
    const triggers = items.map(item => item.querySelector<HTMLElement>('.hp26-pex__trigger'));
    let locked = 0;
    const activate = (index: number) => {
      layers.forEach((layer, i) => layer.classList.toggle('is-lit', i === 2 - index));
      chipsets.forEach((chipset, i) => chipset.classList.toggle('is-lit', i === index));
    };
    triggers.forEach((button, i) => {
      if (!button) return;
      listen(button, 'click', () => {
        locked = Date.now();
        items.forEach((item, j) => {
          if (j === i) return;
          item.classList.remove('is-open');
          item.querySelector('.hp26-pex__panel')?.setAttribute('aria-hidden', 'true');
          triggers[j]?.setAttribute('aria-expanded', 'false');
        });
        activate(i);
      });
    });
    if (supportsObserver) {
      const observer = new IntersectionObserver(
        entries => {
          if (Date.now() - locked < 1500) return;
          entries.forEach(entry => {
            if (entry.isIntersecting) activate(items.indexOf(entry.target as HTMLElement));
          });
        },
        { rootMargin: '-38% 0px -38% 0px', threshold: 0 }
      );
      items.forEach(item => observer.observe(item));
      cleanups.push(() => observer.disconnect());
    }
  }

  // ── Product cards open their overview page ──
  const productRoutes = ['/product/cmms-software', '/product/energy-management-software', '/product/connected-refrigeration'];
  all('.hp26-sw__card').forEach((card, i) => {
    const go = () => productRoutes[i] && context.navigate(productRoutes[i]);
    listen(card, 'click', go);
    listen(card, 'keydown', event => {
      const key = (event as KeyboardEvent).key;
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        go();
      }
    });
  });

  // ── AI agent tabs (desktop panel, mobile accordion) with their animations ──
  cleanups.push(attachAgentTabs(root, context, listen));

  return () => {
    abort.abort();
    cleanups.forEach(cleanup => cleanup());
  };
}

function attachAgentTabs(
  root: HTMLElement,
  context: InteractionContext,
  listen: (target: EventTarget, type: string, handler: (event: Event) => void) => void
): () => void {
  const section = root.querySelector<HTMLElement>('.hp26-agents');
  if (!section) return () => undefined;

  const tabs = Array.from(section.querySelectorAll<HTMLElement>('.hp26-agents__tab'));
  const panel = section.querySelector<HTMLElement>('.hp26-agents__panel');
  const panelPreview = panel?.querySelector<HTMLElement>('.hp26-agents__preview') ?? null;
  const mounted = new Map<string, () => void>();
  let generation = 0;

  const clear = (key: string) => {
    mounted.get(key)?.();
    mounted.delete(key);
  };

  const mountInto = (preview: HTMLElement | null, key: string, index: number) => {
    if (!preview || mounted.has(key)) return;
    const token = generation;
    mounted.set(key, () => undefined);
    context.animations.mountAgent(preview, index).then(stop => {
      if (token !== generation || !mounted.has(key)) stop();
      else mounted.set(key, stop);
    });
  };

  const setCopy = (container: Element | null, index: number) => {
    const agent = context.agents[index];
    if (!container || !agent) return;
    const copy = container.querySelector('.hp26-agents__desc p') ?? container.querySelector('p');
    if (copy && agent.description) copy.textContent = agent.description;
    const link = container.querySelector('.hp26-agents__desc a') ?? container.querySelector('a');
    if (link && agent.href) link.setAttribute('href', agent.href);
  };

  const activatePanel = (index: number) => {
    if (!panel || !panelPreview || !panel.offsetParent) return;
    if (panelPreview.getAttribute('data-agent') === String(index) && mounted.has(`panel:${index}`)) return;
    panelPreview.setAttribute('data-agent', String(index));
    Array.from(mounted.keys()).filter(key => key.startsWith('panel:')).forEach(clear);
    panelPreview.innerHTML = '';
    setCopy(panel, index);
    mountInto(panelPreview, `panel:${index}`, index);
  };

  /** The collapsed mobile accordion ships one body in the snapshot; build the rest on first open. */
  const ensureBody = (item: HTMLElement): HTMLElement => {
    let body = item.querySelector<HTMLElement>('.hp26-agents__acc-body');
    if (body) return body;
    body = document.createElement('div');
    body.className = 'hp26-agents__acc-body';
    body.innerHTML =
      '<div class="hp26-agents__preview"></div>' +
      '<div class="hp26-agents__desc"><p></p><a class="hp26-btn hp26-btn--dark hp26-btn--sm" href="/ai-suite">Learn more</a></div>';
    item.appendChild(body);
    return body;
  };

  tabs.forEach((tab, index) => {
    const item = tab.closest('li') as HTMLElement | null;
    if (!item) return;
    listen(tab, 'click', () => {
      tabs.forEach(other => other.classList.remove('is-active'));
      tab.classList.add('is-active');
      window.setTimeout(() => {
        activatePanel(index);
        if (panel && panel.offsetParent) return; // desktop keeps one panel
        tabs.forEach((other, i) => {
          const otherItem = other.closest('li') as HTMLElement | null;
          if (!otherItem) return;
          const open = otherItem === item && !otherItem.classList.contains('is-open');
          otherItem.classList.toggle('is-open', open);
          const body = open ? ensureBody(otherItem) : otherItem.querySelector<HTMLElement>('.hp26-agents__acc-body');
          if (!body) return;
          setCopy(body, i);
          body.style.display = open ? 'block' : 'none';
          if (open) mountInto(body.querySelector('.hp26-agents__preview'), `acc:${i}`, i);
          else clear(`acc:${i}`);
        });
      }, 0);
    });
  });

  const start = Math.max(0, tabs.findIndex(tab => tab.classList.contains('is-active')));
  if (panelPreview) panelPreview.setAttribute('data-agent', '');
  activatePanel(start);

  return () => {
    generation++;
    Array.from(mounted.keys()).forEach(clear);
  };
}

function play(video: HTMLVideoElement) {
  const promise = video.play();
  if (promise) promise.catch(() => undefined);
}
