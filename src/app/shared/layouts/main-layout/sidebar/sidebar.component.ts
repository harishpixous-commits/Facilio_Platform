import { Component, Input, Output, EventEmitter, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, RouterLinkActive } from '@angular/router';
import { NAV_GROUPS } from '../../../../core/models/nav.model';
import { SessionService } from '../../../../core/auth/session.service';
import { OrgApi } from '../../../../core/org/org.api';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, RouterLinkActive],
  template: `
    <aside class="sidebar" [class.collapsed]="collapsed">
      <!-- Logo -->
      <div class="sidebar-brand">
        <div class="brand-logo">
          <svg width="32" height="32" viewBox="0 0 44 44" fill="none">
            <circle cx="22" cy="22" r="20" fill="#0e3aab"/>
            <text x="22" y="28" text-anchor="middle" fill="white" font-family="Poppins" font-weight="800" font-size="22">F</text>
          </svg>
          @if (!collapsed) {
            <div class="brand-text">
              <span class="brand-name">Faci<span class="accent">lio</span></span>
              <span class="brand-tagline">BUILDING MANAGEMENT</span>
            </div>
          }
        </div>
        <button class="sidebar-toggle" (click)="toggleCollapse.emit()" [title]="collapsed ? 'Expand' : 'Collapse'">
          <i class="pi" [class.pi-angle-left]="!collapsed" [class.pi-angle-right]="collapsed"></i>
        </button>
      </div>

      <!-- The organisation using Facilio (Settings › Organisation) -->
      @if (org.brand(); as b) {
        @if (!collapsed && (b.LogoUrl || b.DisplayName)) {
          <div class="org-chip" [title]="b.DisplayName">
            @if (b.LogoUrl) { <img [src]="b.LogoUrl" alt="" /> }
            <span>{{ b.DisplayName }}</span>
          </div>
        }
      }

      <!-- Navigation -->
      <nav class="sidebar-nav">
        @for (group of navGroups(); track group.label) {
          <div class="nav-group">
            @if (!collapsed) {
              <div class="nav-group-label">{{ group.label }}</div>
            }
            @for (item of group.items; track item.route) {
              <a class="nav-item"
                 [routerLink]="item.route"
                 routerLinkActive="active"
                 [routerLinkActiveOptions]="{ exact: item.route === '/app' }"
                 [title]="item.label">
                <i [class]="item.icon"></i>
                @if (!collapsed) {
                  <span class="nav-label">{{ item.label }}</span>
                }
                @if (item.badge && !collapsed) {
                  <span class="nav-badge">{{ item.badge }}</span>
                }
              </a>
            }
          </div>
        }
      </nav>
    </aside>

    <!-- Mobile overlay -->
    @if (!collapsed) {
      <div class="sidebar-overlay" (click)="toggleCollapse.emit()"></div>
    }
  `,
  styleUrl: './sidebar.component.scss'
})
export class SidebarComponent {
  @Input() collapsed = false;
  @Output() toggleCollapse = new EventEmitter<void>();

  private readonly session = inject(SessionService);
  readonly org = inject(OrgApi);

  constructor() { this.org.loadBrand(); }

  /** Only the modules the signed-in role can open; empty groups are hidden. */
  readonly navGroups = computed(() => {
    this.session.profile();
    return NAV_GROUPS
      .map(group => ({ ...group, items: group.items.filter(item => this.session.canAny(item.permission)) }))
      .filter(group => group.items.length > 0);
  });
}
