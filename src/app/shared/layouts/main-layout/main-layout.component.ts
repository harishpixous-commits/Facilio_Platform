import { Component, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter } from 'rxjs';
import { SidebarComponent } from './sidebar/sidebar.component';
import { TopbarComponent } from './topbar/topbar.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterModule, SidebarComponent, TopbarComponent],
  template: `
    <div class="app-shell" [class.sidebar-collapsed]="sidebarCollapsed()">
      <div class="sidebar-backdrop" (click)="sidebarCollapsed.set(true)"></div>
      <app-sidebar
        [collapsed]="sidebarCollapsed()"
        (toggleCollapse)="sidebarCollapsed.set(!sidebarCollapsed())"
        (click)="onSidebarClick($event)"
      />
      <div class="app-main">
        <app-topbar (toggleSidebar)="sidebarCollapsed.set(!sidebarCollapsed())" />
        <main class="app-content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styleUrl: './main-layout.component.scss'
})
export class MainLayoutComponent {
  /** On phones and tablets the sidebar is a drawer: closed at start and after each navigation. */
  private static readonly drawerWidth = 1100;
  sidebarCollapsed = signal(MainLayoutComponent.isDrawer());

  constructor(router: Router) {
    router.events.pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe((event) => {
      if (MainLayoutComponent.isDrawer()) this.sidebarCollapsed.set(true);
      const url = router.parseUrl((event as NavigationEnd).urlAfterRedirects);
      if (url.fragment) {
        const target = document.getElementById(url.fragment);
        target?.scrollIntoView({ block: 'start' });
      } else {
        window.scrollTo({ top: 0, left: 0 });
      }
    });
  }

  /** A tapped link closes the drawer even when it points at the current page. */
  onSidebarClick(event: Event): void {
    if (MainLayoutComponent.isDrawer() && (event.target as HTMLElement | null)?.closest('a')) this.sidebarCollapsed.set(true);
  }

  private static isDrawer(): boolean {
    return typeof window !== 'undefined' && window.innerWidth <= MainLayoutComponent.drawerWidth;
  }
}
