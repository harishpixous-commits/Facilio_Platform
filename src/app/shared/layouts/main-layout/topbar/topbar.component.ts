import { Component, Output, EventEmitter, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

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
          <div class="user-avatar">JD</div>
          <div class="user-info">
            <span class="user-name">John Doe</span>
            <span class="user-role">Owner</span>
          </div>
          <i class="pi pi-chevron-down" style="font-size: 11px;"></i>
        </button>

        @if (showUserMenu()) {
          <div class="user-dropdown">
            <div class="dropdown-header">
              <div class="user-avatar user-avatar-lg">JD</div>
              <div>
                <div class="user-name">John Doe</div>
                <div class="user-email">john&#64;pixous.com</div>
              </div>
            </div>
            <div class="dropdown-divider"></div>
            <a class="dropdown-item"><i class="pi pi-user"></i> Profile</a>
            <a class="dropdown-item"><i class="pi pi-list"></i> Sessions</a>
            <div class="dropdown-divider"></div>
            <a class="dropdown-item dropdown-item-danger" routerLink="/login">
              <i class="pi pi-sign-out"></i> Sign out
            </a>
          </div>
        }
      </div>
    </header>
  `,
  styleUrl: './topbar.component.scss'
})
export class TopbarComponent {
  @Output() toggleSidebar = new EventEmitter<void>();
  showSearch = signal(false);
  showUserMenu = signal(false);
}
