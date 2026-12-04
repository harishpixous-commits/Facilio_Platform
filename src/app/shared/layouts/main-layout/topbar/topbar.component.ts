import { Component, OnDestroy, Output, EventEmitter, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { DemoStore } from '../../../../core/demo/demo.store';
import { SessionService } from '../../../../core/auth/session.service';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <header class="topbar">
      <div class="topbar-left">
        <button class="topbar-menu-btn" (click)="toggleSidebar.emit()">
          <i class="pi pi-bars"></i>
        </button>

        <!-- AI Search -->
        <button class="topbar-search" (click)="showSearch.set(true)">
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

        <!-- Building Selector -->
        <button class="topbar-building">
          <i class="pi pi-building"></i>
          <span>All Buildings</span>
          <i class="pi pi-chevron-down" style="font-size: 11px;"></i>
        </button>

        <!-- Notifications -->
        <button class="topbar-icon-btn" routerLink="/notifications">
          <i class="pi pi-bell"></i>
          <span class="notif-badge">3</span>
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
  `,
  styleUrl: './topbar.component.scss'
})
export class TopbarComponent implements OnDestroy {
  @Output() toggleSidebar = new EventEmitter<void>();

  private readonly demo = inject(DemoStore);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  showSearch = signal(false);
  showUserMenu = signal(false);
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

  signOut() {
    this.demo.endSession();
    this.session.logout();
  }

  ngOnDestroy() {
    window.clearInterval(this.timer);
  }
}
