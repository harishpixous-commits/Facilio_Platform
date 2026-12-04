import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  inject,
  input,
  signal,
  viewChild
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { SiteApiService } from '../data/site-api.service';
import { SiteAssistantSettings, SiteLink } from '../data/site.models';

interface Turn {
  question: string;
  answer: string | null;
  link?: SiteLink;
  failed?: boolean;
}

/** "Ask Facilio AI": the launcher and panel on every website page, answered by POST /api/v1/site/assistant. */
@Component({
  selector: 'site-assistant',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  styleUrl: './site-assistant.component.scss',
  template: `
    <div class="aim-root">
      <button class="aim-launcher" type="button" aria-haspopup="dialog" [class.is-hidden]="open()"
              [attr.aria-expanded]="open()" (click)="toggle()">
        <span class="aim-liquid aim-liquid--launcher" aria-hidden="true">
          <span class="hd-liquid hd-liquid--violet"><span class="hd-liquid__fluid">
            <span class="hd-liquid__blob hd-liquid__blob--a"></span><span class="hd-liquid__blob hd-liquid__blob--b"></span>
            <span class="hd-liquid__blob hd-liquid__blob--c"></span><span class="hd-liquid__blob hd-liquid__blob--d"></span>
            <span class="hd-liquid__blob hd-liquid__blob--e"></span>
          </span></span>
        </span>
        <span>{{ settings().launcherLabel }}</span>
      </button>

      @if (open()) {
        <div class="aim-panel" role="dialog" aria-modal="false" [attr.aria-label]="settings().title">
          <header class="aim-head">
            <div class="aim-title"><strong>{{ settings().title }}</strong><span>{{ settings().subtitle }}</span></div>
            <div class="aim-tools">
              <button type="button" title="New chat" aria-label="New chat" (click)="reset()">⤢</button>
              <button type="button" title="Close" aria-label="Close" (click)="close()">×</button>
            </div>
          </header>
          <div class="aim-body" #body>
            @if (!turns().length) {
              <div class="aim-orb" aria-hidden="true">
                <span class="halo"></span><span class="ring r3"></span><span class="ring r1"></span><span class="ring r2"></span>
                <span class="aim-liquid aim-liquid--panel">
                  <span class="hd-liquid hd-liquid--violet" style="--hd-liquid-blur:3px"><span class="hd-liquid__fluid">
                    <span class="hd-liquid__blob hd-liquid__blob--a"></span><span class="hd-liquid__blob hd-liquid__blob--b"></span>
                    <span class="hd-liquid__blob hd-liquid__blob--c"></span><span class="hd-liquid__blob hd-liquid__blob--d"></span>
                    <span class="hd-liquid__blob hd-liquid__blob--e"></span>
                  </span></span>
                </span>
              </div>
              <h2>{{ settings().heading }}</h2>
              <p class="aim-sub">{{ settings().intro }}</p>
              <div class="aim-cards">
                @for (card of settings().cards; track card.href) {
                  <a class="aim-card" [attr.href]="card.href"><strong>{{ card.title }}</strong><span>{{ card.description }}</span></a>
                }
              </div>
            } @else {
              <div class="aim-thread" aria-live="polite">
                @for (turn of turns(); track $index) {
                  <div class="aim-msg aim-msg--you"><strong>You</strong><span>{{ turn.question }}</span></div>
                  <div class="aim-msg" [class.aim-msg--error]="turn.failed">
                    <strong>{{ settings().title }}</strong>
                    @if (turn.answer === null) {
                      <span class="aim-typing" aria-label="Answering"><i></i><i></i><i></i></span>
                    } @else {
                      <span>{{ turn.answer }}</span>
                      @if (turn.link; as link) {
                        <a class="aim-link" [attr.href]="link.href">{{ link.label }} →</a>
                      }
                    }
                  </div>
                }
              </div>
            }
            <div class="aim-ctas">
              @if (settings().primaryLink; as link) {
                <a class="aim-pill dark" [attr.href]="link.href">{{ link.label }}</a>
              }
              @if (settings().secondaryLink; as link) {
                <a class="aim-pill" [attr.href]="link.href">{{ link.label }}</a>
              }
            </div>
          </div>
          <form class="aim-input" (ngSubmit)="ask()">
            <input #input type="text" name="question" placeholder="Ask Facilio anything..." aria-label="Ask Facilio anything"
                   maxlength="500" autocomplete="off" [(ngModel)]="question" />
            <button type="submit" aria-label="Send" [disabled]="busy() || !question.trim()">↑</button>
          </form>
          <p class="aim-note">AI can make mistakes. By chatting, you agree to our <a [attr.href]="settings().privacyHref">Privacy Policy</a>.</p>
        </div>
      }
    </div>
  `
})
export class SiteAssistantComponent {
  readonly settings = input.required<SiteAssistantSettings>();

  protected readonly open = signal(false);
  protected readonly busy = signal(false);
  protected readonly turns = signal<Turn[]>([]);
  protected question = '';

  private readonly api = inject(SiteApiService);
  private readonly input = viewChild<ElementRef<HTMLInputElement>>('input');
  private readonly body = viewChild<ElementRef<HTMLElement>>('body');

  @HostListener('document:keydown.escape')
  protected close() {
    this.open.set(false);
  }

  protected toggle() {
    this.open.update(open => !open);
    if (this.open()) setTimeout(() => this.input()?.nativeElement.focus({ preventScroll: true }));
  }

  protected reset() {
    this.turns.set([]);
    this.question = '';
  }

  protected async ask() {
    const question = this.question.trim();
    if (!question || this.busy()) return;
    this.question = '';
    this.busy.set(true);
    this.turns.update(turns => [...turns, { question, answer: null }]);
    this.scrollDown();
    try {
      const reply = await firstValueFrom(this.api.ask(question));
      this.answer({ answer: reply.answer, link: reply.link });
    } catch {
      this.answer({ answer: 'I could not answer right now. Please try again, or book a demo to talk to the team.', failed: true });
    } finally {
      this.busy.set(false);
      this.scrollDown();
    }
  }

  private answer(update: Partial<Turn>) {
    this.turns.update(turns => turns.map((turn, i) => (i === turns.length - 1 ? { ...turn, ...update } : turn)));
  }

  private scrollDown() {
    setTimeout(() => {
      const body = this.body()?.nativeElement;
      if (body) body.scrollTop = body.scrollHeight;
    });
  }
}
