import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  inject,
  signal
} from '@angular/core';

/**
 * The FM Co-Pilot console, rebuilt from the old site's clip as live code.
 *
 * Motion spec (motion-faithful clone, Premium personality):
 *   chip        enter  320ms  ease-out  y +10 -> 0, opacity 0 -> 1
 *   prompt      typing 26ms a character, starts 420ms after the section is seen
 *   send press  scale 0.94 -> 1, 140ms
 *   answer      enter  320ms  ease-out  y +10 -> 0, opacity 0 -> 1, 260ms after typing
 *   answer rows stagger 90ms, 300ms each, y +8 -> 0
 *   hold        4.6s, then the thread resets in 240ms and plays again
 * Only transform and opacity move. Off screen, the timeline stops.
 */
const PROMPT = 'Hey FM Co-Pilot, give me all the open P1 tickets for this month.';

const ANSWER = [
  'Building A: 3 open P1 WOs — HVAC failure, Power outage, Access control issue',
  'Building B: 4 open P1 WOs — Elevator malfunction, Water leak, Fire alarm fault, Chiller unit alert',
  'Building C: 2 open P1 WOs — Lift door sensor, Generator low fuel'
];

type Phase = 'idle' | 'typing' | 'thinking' | 'answer';

@Component({
  selector: 'site-v3-ai-console',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="v3-console" [class.is-answer]="phase() === 'answer'">
      <header class="v3-console-head">
        <span class="v3-console-chip">
          <span class="v3-ai-badge v3-ai-badge-sm"></span>
          FM Co-Pilot
        </span>
        <span class="v3-console-live"><i></i> Live</span>
      </header>

      <div class="v3-console-thread">
        @if (typed()) {
          <p class="v3-console-me">{{ typed() }}<span class="v3-console-caret" aria-hidden="true"></span></p>
        }

        @if (phase() === 'thinking') {
          <p class="v3-console-thinking" aria-label="The agent is reading the records">
            <span></span><span></span><span></span>
          </p>
        }

        @if (phase() === 'answer') {
          <div class="v3-console-ai">
            <span class="v3-ai-badge v3-ai-badge-sm"></span>
            <div class="v3-console-bubble">
              <strong>Here you go</strong>
              <ul>
                @for (line of lines(); track line) {
                  <li>{{ line }}</li>
                }
              </ul>
            </div>
          </div>
        }
      </div>

      <div class="v3-console-input">
        <span>Ask anything…</span>
        <span class="v3-console-send" aria-hidden="true">→</span>
      </div>
    </div>
  `
})
export class SiteV3AiConsoleComponent {
  readonly typed = signal('');
  readonly phase = signal<Phase>('idle');
  readonly lines = signal<string[]>([]);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private timers: number[] = [];
  private typer = 0;
  private observer: IntersectionObserver | null = null;

  constructor() {
    if (this.reduce) {
      this.typed.set(PROMPT);
      this.phase.set('answer');
      this.lines.set(ANSWER);
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) this.play();
          else this.stop();
        }
      },
      { threshold: 0.25 }
    );
    this.observer.observe(this.host.nativeElement);

    this.destroyRef.onDestroy(() => {
      this.stop();
      this.observer?.disconnect();
    });
  }

  private later(fn: () => void, ms: number): void {
    this.timers.push(window.setTimeout(fn, ms));
  }

  private stop(): void {
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
    window.clearInterval(this.typer);
  }

  private play(): void {
    this.stop();
    this.typed.set('');
    this.lines.set([]);
    this.phase.set('typing');

    this.later(() => {
      let index = 0;
      this.typer = window.setInterval(() => {
        index += 1;
        this.typed.set(PROMPT.slice(0, index));
        if (index >= PROMPT.length) {
          window.clearInterval(this.typer);
          this.later(() => this.phase.set('thinking'), 260);
          this.later(() => {
            this.phase.set('answer');
            this.lines.set([ANSWER[0]]);
            this.later(() => this.lines.set(ANSWER.slice(0, 2)), 90);
            this.later(() => this.lines.set(ANSWER), 180);
          }, 980);
          this.later(() => this.play(), 6200);
        }
      }, 26);
    }, 420);
  }
}
