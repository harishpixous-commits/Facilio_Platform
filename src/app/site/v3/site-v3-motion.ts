/**
 * Scroll motion for the new public website: reveal, parallax, progress and counters.
 *
 * All work is plain DOM work inside the shell, so the OnPush page views never
 * need change detection for an animation. Reduced motion is respected.
 */

export interface SiteMotion {
  destroy(): void;
}

const REVEAL_SELECTOR = [
  '.v3-hero-copy > *',
  '.v3-hero-art',
  '.v3-stats > div',
  '.v3-page-head > *',
  '.v3-section-head',
  '.v3-eyebrow',
  '.v3-card',
  '.v3-role',
  '.v3-solution',
  '.v3-plan',
  '.v3-case',
  '.v3-principle',
  '.v3-steps > li',
  '.v3-chain > li',
  '.v3-split > *',
  '.v3-list > li',
  '.v3-quote',
  '.v3-cta > *',
  '.v3-art-frame',
  '.v3-band-art',
  '.v3-about > *',
  '.v3-aside-card',
  '.v3-form > *',
  '.v3-ai-head > *',
  '.v3-ai-tab',
  '.v3-ai-stage',
  '.v3-suite-copy > *',
  '.v3-suite-stage',
  '.v3-bento-lead',
  '.v3-platform-header > *',
  '.v3-plat-card',
  '.v3-plat-layer',
  '.v3-platform-art',
  '.v3-metric',
  '.v3-testimonial-card',
  '.v3-integration-item',
  '.v3-security-badge',
  '.v3-security-copy > *',
  '.v3-faq-item',
  '.v3-film-hero-overlay > *',
  '.v3-trust-label',
  '.v3-ai2-tabs',
  '.v3-ai2-stage',
  '.v3-ai2-desc',
  '.v3-mcp-top > *',
  '.v3-mcp-node',
  '.v3-mcp-hub',
  '.v3-mcp-step'
].join(',');

/** Looping footage only plays while it is on screen. */
const LOOP_SELECTOR = '.v3-ai-stage video';

const IMAGE_SELECTOR = '.v3-art-frame, .v3-band-art, .v3-solution, .v3-case, .v3-aside-card';

const STEP_DELAY = 60;
const MAX_STEPS = 6;

export function startSiteMotion(root: HTMLElement): SiteMotion {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const targets = Array.from(root.querySelectorAll<HTMLElement>(REVEAL_SELECTOR));
  const counters = Array.from(root.querySelectorAll<HTMLElement>('[data-v3-count]'));
  const parallax = Array.from(root.querySelectorAll<HTMLElement>('[data-v3-parallax]'));
  const loops = Array.from(root.querySelectorAll<HTMLVideoElement>(LOOP_SELECTOR));
  const lit = Array.from(
    root.querySelectorAll<HTMLElement>(
      [
        '.v3-card',
        '.v3-solution',
        '.v3-case',
        '.v3-plan',
        '.v3-role',
        '.v3-metric',
        '.v3-testimonial-card',
        '.v3-integration-item',
        '.v3-principle',
        '.v3-security-badge',
        '.v3-plat-card',
        '.v3-aside-card',
        '.v3-bento-lead',
        '.v3-mcp-node',
        '.v3-chain > li',
        '.v3-faq-item',
        '.v3-demos-mockup-card'
      ].join(',')
    )
  );

  /** Move the card's soft light to the pointer. Percentage-based for tilt calc. */
  const onPointer = (event: PointerEvent): void => {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const px = Math.round((x / rect.width) * 100);
    const py = Math.round((y / rect.height) * 100);
    el.style.setProperty('--v3-mx', `${px}%`);
    el.style.setProperty('--v3-my', `${py}%`);
  };
  for (const el of lit) el.addEventListener('pointermove', onPointer, { passive: true });
  const bar = root.querySelector<HTMLElement>('.v3-progress span');

  const loopObserver =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              const video = entry.target as HTMLVideoElement;
              if (entry.isIntersecting) void video.play().catch(() => undefined);
              else video.pause();
            }
          },
          { threshold: 0.08 }
        )
      : null;
  for (const video of loops) loopObserver?.observe(video);

  /** A full-screen film that plays as the page scrolls through it. */
  interface Film {
    el: HTMLElement;
    video: HTMLVideoElement | null;
    meter: HTMLElement | null;
    target: number;
  }
  const films: Film[] = Array.from(root.querySelectorAll<HTMLElement>('[data-v3-film]')).map((el) => ({
    el,
    video: el.querySelector<HTMLVideoElement>('video'),
    meter: el.querySelector<HTMLElement>('.v3-film-meter span'),
    target: 0
  }));

  if (reduce) {
    for (const film of films) void film.video?.play().catch(() => undefined);
  }

  const runCounter = (el: HTMLElement): void => {
    const target = Number.parseFloat(el.dataset['v3Count'] ?? '');
    if (!Number.isFinite(target)) return;
    const suffix = el.dataset['v3Suffix'] ?? '';
    if (reduce) {
      el.textContent = `${target}${suffix}`;
      return;
    }
    const start = performance.now();
    const duration = 1100;
    const tick = (now: number): void => {
      const ratio = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - ratio, 3);
      el.textContent = `${Math.round(target * eased)}${suffix}`;
      if (ratio < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  for (const el of targets) {
    el.classList.add('v3-anim');
    if (el.matches(IMAGE_SELECTOR)) el.classList.add('v3-anim-img');
    const parent = el.parentElement;
    if (parent) {
      const peers = Array.from(parent.children).filter((child) => child.matches(REVEAL_SELECTOR));
      const order = peers.indexOf(el);
      if (order > 0) {
        el.style.setProperty('--v3-delay', `${Math.min(order, MAX_STEPS) * STEP_DELAY}ms`);
      }
    }
  }

  const observer =
    !reduce && typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              const el = entry.target as HTMLElement;
              el.classList.add('is-in');
              if (el.dataset['v3Count'] !== undefined) runCounter(el);
              observer?.unobserve(el);
            }
          },
          { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
        )
      : null;

  if (observer) {
    for (const el of targets) observer.observe(el);
    for (const el of counters) observer.observe(el);
  } else {
    for (const el of targets) el.classList.add('is-in');
    for (const el of counters) runCounter(el);
  }

  let frame = 0;
  let filmFrame = 0;

  /** Ease the play head toward the scroll position, like a real scrub. */
  const stepFilm = (): void => {
    filmFrame = 0;
    let again = false;
    for (const film of films) {
      const video = film.video;
      if (!video || video.readyState < 1 || !video.duration) continue;
      if (video.seeking) {
        again = true;
        continue;
      }
      const diff = film.target - video.currentTime;
      if (Math.abs(diff) < 0.02) continue;
      video.currentTime = Math.max(0, video.currentTime + diff * 0.3);
      again = true;
    }
    if (again) filmFrame = requestAnimationFrame(stepFilm);
  };

  const updateFilms = (): void => {
    if (reduce || !films.length) return;
    let near = false;
    for (const film of films) {
      const rect = film.el.getBoundingClientRect();
      const total = Math.max(1, film.el.offsetHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -rect.top / total));
      film.el.style.setProperty('--v3-film-p', progress.toFixed(4));
      if (film.meter) film.meter.style.transform = `scaleX(${progress.toFixed(4)})`;
      const video = film.video;
      if (video && video.duration) film.target = progress * Math.max(0, video.duration - 0.05);
      if (rect.bottom > -200 && rect.top < window.innerHeight + 200) near = true;
    }
    if (near && !filmFrame) filmFrame = requestAnimationFrame(stepFilm);
  };

  const update = (): void => {
    frame = 0;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) {
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
    updateFilms();
    if (reduce || !parallax.length) return;
    const vh = window.innerHeight;
    for (const el of parallax) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -160 || rect.top > vh + 160) continue;
      const speed = Number.parseFloat(el.dataset['v3Parallax'] ?? '') || 0.06;
      const offset = (rect.top + rect.height / 2 - vh / 2) * -speed;
      el.style.setProperty('--v3-py', `${offset.toFixed(1)}px`);
    }
  };

  const onScroll = (): void => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  return {
    destroy(): void {
      observer?.disconnect();
      loopObserver?.disconnect();
      for (const video of loops) video.pause();
      for (const el of lit) el.removeEventListener('pointermove', onPointer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
      if (filmFrame) cancelAnimationFrame(filmFrame);
      for (const film of films) film.video?.pause();
    }
  };
}
