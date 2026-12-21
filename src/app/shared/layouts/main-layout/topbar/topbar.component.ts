import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, HostListener, OnDestroy, Output, EventEmitter, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { DemoStore } from '../../../../core/demo/demo.store';
import { SessionService } from '../../../../core/auth/session.service';
import { BuildingScope } from '../../../../core/scope/building-scope.service';
import { NotificationsApi } from '../../../../core/notifications/notifications.api';
import { SignalRService } from '../../../../core/realtime/signalr.service';
import { AiAnswer, AiApi } from '../../../../core/ai/ai.api';
import { apiErrorMessage } from '../../../../core/api/api.config';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <header class="topbar">
      <div class="topbar-left">
        <button class="topbar-menu-btn" (click)="toggleSidebar.emit()">
          <i class="pi pi-bars"></i>
        </button>

        <!-- AI Search -->
        <button class="topbar-search" (click)="openSearch()">
          <i class="pi pi-search"></i>
          <span>Search AI</span>
          <kbd>⌘K</kbd>
        </button>
      </div>

      <div class="topbar-right">
        @if (isDemo()) {
          <span class="session-chip" title="The demo closes automatically">
            <i class="pi pi-clock"></i> Demo {{ demoLeft() }}
          </span>
        } @else if (current()) {
          <span class="session-chip paid"><i class="pi pi-verified"></i> Paid workspace</span>
        }

        <!-- Building Selector (bug B-010: a real picker that scopes the screens) -->
        <div class="topbar-menu-wrap">
          <button class="topbar-building" [disabled]="!scope.available()" (click)="showBuildings.set(!showBuildings())">
            <i class="pi pi-building"></i>
            <span>{{ scope.selectedName() }}</span>
            <i class="pi pi-chevron-down" style="font-size: 11px;"></i>
          </button>
          @if (showBuildings() && scope.available()) {
            <div class="dropdown user-dropdown building-dropdown">
              <button class="dropdown-item" [class.active]="!scope.selectedId()" (click)="chooseBuilding(null)">
                <i class="pi pi-th-large"></i> All buildings
              </button>
              <div class="dropdown-divider"></div>
              @for (b of scope.buildings(); track b.Id) {
                <button class="dropdown-item" [class.active]="scope.selectedId() === b.Id" (click)="chooseBuilding(b.Id)">
                  <i class="pi pi-building"></i> {{ b.Name }}
                </button>
              }
            </div>
          }
        </div>

        <!-- Notifications -->
        <button class="topbar-icon-btn" routerLink="/app/notifications">
          <i class="pi pi-bell"></i>
          @if (unread() > 0) {
            <span class="notif-badge">{{ unread() > 99 ? '99+' : unread() }}</span>
          }
        </button>

        <!-- User menu -->
        <button class="topbar-user" (click)="showUserMenu.set(!showUserMenu())">
          <div class="user-avatar">{{ initials() }}</div>
          <div class="user-info">
            <span class="user-name">{{ displayName() }}</span>
            <span class="user-role">{{ displayRole() }}</span>
          </div>
          <i class="pi pi-chevron-down" style="font-size: 11px;"></i>
        </button>

        @if (showUserMenu()) {
          <div class="user-dropdown">
            <div class="dropdown-header">
              <div class="user-avatar user-avatar-lg">{{ initials() }}</div>
              <div>
                <div class="user-name">{{ displayName() }}</div>
                <div class="user-email">{{ displayEmail() }}</div>
              </div>
            </div>
            @if (isDemo()) {
              <div class="dropdown-demo">
                <i class="pi pi-clock"></i>
                Demo ends in {{ demoLeft() }}. Then choose a plan to keep the workspace.
              </div>
            }
            <div class="dropdown-divider"></div>
            <a class="dropdown-item"><i class="pi pi-user"></i> Profile</a>
            <a class="dropdown-item"><i class="pi pi-list"></i> Sessions</a>
            @if (current()) {
              <a class="dropdown-item" routerLink="/products"><i class="pi pi-credit-card"></i> Plans and billing</a>
            }
            <div class="dropdown-divider"></div>
            <a class="dropdown-item dropdown-item-danger" routerLink="/login" (click)="signOut()">
              <i class="pi pi-sign-out"></i> Sign out
            </a>
          </div>
        }
      </div>
    </header>

    <!-- AI search panel (⌘K) -->
    @if (showSearch()) {
      <div class="ai-overlay" (click)="closeSearch()">
        <div class="ai-panel" (click)="$event.stopPropagation()">
          <div class="ai-input-row">
            <i class="pi pi-sparkles"></i>
            <input class="ai-input" type="text" placeholder="Ask about buildings, invoices, work orders…"
                   autofocus [(ngModel)]="question" [ngModelOptions]="{ standalone: true }"
                   (keydown.enter)="ask()" />
            <button class="ai-close" (click)="closeSearch()" aria-label="Close"><i class="pi pi-times"></i></button>
          </div>

          @if (aiLoading()) {
            <div class="ai-muted"><i class="pi pi-spin pi-spinner"></i> Looking through your data…</div>
          } @else if (aiError()) {
            <div class="ai-error">{{ aiError() }}</div>
          } @else if (answer(); as a) {
            <div class="ai-answer">{{ a.Answer }}</div>
            @if (a.Facts.length) {
              <div class="ai-facts">
                @for (f of a.Facts; track f.Label) {
                  <div class="ai-fact"><span class="l">{{ f.Label }}</span><span class="v">{{ f.Value }}</span></div>
                }
              </div>
            }
            @if (a.Link) {
              <a class="ai-link" [routerLink]="a.Link" (click)="closeSearch()">Open the module <i class="pi pi-arrow-right"></i></a>
            }
          } @else if (suggestions().length) {
            <div class="ai-suggestions">
              @for (s of suggestions(); track s) {
                <button class="ai-chip" (click)="ask(s)">{{ s }}</button>
              }
            </div>
          }
        </div>
      </div>
    }
  `,
  styleUrl: './topbar.component.scss'
})
export class TopbarComponent implements OnDestroy {
  @Output() toggleSidebar = new EventEmitter<void>();

  private readonly demo = inject(DemoStore);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationsApi);
  private readonly realtime = inject(SignalRService);
  private readonly ai = inject(AiApi);

  readonly scope = inject(BuildingScope);

  showSearch = signal(false);
  showUserMenu = signal(false);
  showBuildings = signal(false);
  readonly unread = signal(0);
  readonly question = signal('');
  readonly answer = signal<AiAnswer | null>(null);
  readonly suggestions = signal<string[]>([]);
  readonly aiLoading = signal(false);
  readonly aiError = signal('');

  private readonly tick = signal(Date.now());
  private readonly timer = window.setInterval(() => {
    this.tick.set(Date.now());
    const session = this.demo.session();
    if (session && session.mode === 'demo' && this.demo.expired(session)) {
      this.demo.endSession();
      this.session.logout(false);
      void this.router.navigate(['/products'], { queryParams: { expired: 1 } });
    }
  }, 1000);
  private readonly unreadTimer = window.setInterval(() => this.refreshUnread(), 300_000);

  readonly current = this.demo.session;
  readonly isDemo = computed(() => this.demo.session()?.mode === 'demo');
  // The signed-in user from the API session; the demo account only when there is none.
  readonly displayName = computed(() => this.session.profile()?.FullName || this.current()?.account.name || '');
  readonly displayRole = computed(() => this.session.primaryRole() || this.current()?.account.role || '');
  readonly displayEmail = computed(() => this.session.profile()?.Email || this.current()?.account.email || '');
  readonly initials = computed(() => {
    const name = this.displayName().trim();
    return name.split(/\s+/).map(part => part.charAt(0)).slice(0, 2).join('').toUpperCase() || '?';
  });
  readonly demoLeft = computed(() => {
    this.tick();
    const session = this.demo.session();
    if (!session || session.mode !== 'demo') return '';
    const total = this.demo.remainingSeconds(session);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  });

  constructor() {
    this.scope.load();
    this.refreshUnread();
    this.notifications.changed.pipe(takeUntilDestroyed()).subscribe(() => this.refreshUnread());
    this.realtime.connect();
    this.realtime.notification.pipe(takeUntilDestroyed()).subscribe(() => this.refreshUnread());
  }

  @HostListener('window:keydown', ['$event'])
  onShortcut(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.openSearch();
    }
    if (event.key === 'Escape' && this.showSearch()) this.closeSearch();
  }

  chooseBuilding(id: string | null): void {
    this.scope.set(id);
    this.showBuildings.set(false);
  }

  openSearch(): void {
    this.showSearch.set(true);
    this.answer.set(null);
    this.aiError.set('');
    if (this.suggestions().length === 0) {
      this.ai.suggestions().subscribe({
        next: list => this.suggestions.set(list ?? []),
        error: () => this.suggestions.set([])
      });
    }
  }

  closeSearch(): void {
    this.showSearch.set(false);
  }

  ask(text?: string): void {
    const question = (text ?? this.question()).trim();
    if (!question || this.aiLoading()) return;
    this.question.set(question);
    this.aiLoading.set(true);
    this.aiError.set('');
    this.answer.set(null);
    this.ai.ask(question).subscribe({
      next: answer => { this.aiLoading.set(false); this.answer.set(answer); },
      error: err => {
        this.aiLoading.set(false);
        this.aiError.set(apiErrorMessage(err, 'The AI assistant is not available right now.'));
      }
    });
  }

  signOut() {
    this.demo.endSession();
    this.session.logout();
  }

  ngOnDestroy() {
    window.clearInterval(this.timer);
    window.clearInterval(this.unreadTimer);
    this.realtime.disconnect();
  }

  private refreshUnread(): void {
    this.notifications.unreadCount().subscribe({
      next: result => this.unread.set(result.Count ?? 0),
      // 403 when the role cannot see notifications, or the API is down: no badge.
      error: () => this.unread.set(0)
    });
  }
}
