import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { SiteNavItem } from '../data/site.models';

/**
 * The Platform / Resources / Company menu body. In the mobile accordion each
 * section folds open on its own; in the desktop dropdown (`expanded`) every
 * section is open at once.
 */
@Component({
  selector: 'site-mega-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './site-mega-menu.component.scss',
  host: { '[class.is-expanded]': 'expanded()' },
  template: `
    <div class="mm">
      @if (item().groups; as groups) {
        @for (group of groups; track $index) {
          <section class="mm-group" [class.mm-group--ruled]="group.ruled">
            @if (group.overline) {
              <p class="mm-overline">{{ group.overline }}</p>
            }
            @for (section of group.sections; track section.label) {
              @let key = $index + ':' + section.label;
              <div class="mm-section" [class.is-open]="expanded() || isOpen(key)">
                <button class="mm-toggle" type="button" [attr.aria-expanded]="expanded() || isOpen(key)"
                        [disabled]="expanded()" (click)="toggle(key)">
                  @if (section.icon) {
                    <img alt="" height="18" width="18" loading="lazy" [src]="section.icon" />
                  }
                  <span class="mm-label">{{ section.label }}</span>
                  @if (section.badge) {
                    <span [class]="'mm-badge mm-badge--' + (section.badgeKind ?? 'new')">{{ section.badge }}</span>
                  }
                  <img alt="" class="mm-chevron" height="16" width="16" loading="lazy" src="/site-assets/images/navbar/v2/chevron.svg" />
                </button>
                <div class="mm-panel" [style.display]="expanded() || isOpen(key) ? 'flex' : 'none'">
                  @for (link of section.links; track link.href) {
                    <ng-container *ngTemplateOutlet="item_; context: { $implicit: link }" />
                  }
                  @for (agent of section.agents ?? []; track agent.href) {
                    <div class="mm-agent">
                      <ng-container *ngTemplateOutlet="item_; context: { $implicit: agent }" />
                      @if (agent.pages?.length) {
                        <div class="mm-pages">
                          @for (page of agent.pages; track page.href) {
                            <a class="mm-page" [attr.href]="page.href">{{ page.name }}</a>
                          }
                        </div>
                      }
                    </div>
                  }
                  @if (section.more; as more) {
                    <a class="mm-more" [attr.href]="more.href">
                      {{ more.label }}<span class="mm-sr"> {{ more.srLabel }}</span>
                      <img alt="" height="12" width="12" loading="lazy" src="/site-assets/images/navbar/v2/arrow.svg" />
                    </a>
                  }
                </div>
              </div>
            }
          </section>
        }
      } @else {
        @for (link of item().links ?? []; track link.href) {
          <ng-container *ngTemplateOutlet="item_; context: { $implicit: link }" />
        }
      }
    </div>

    <ng-template #item_ let-link>
      <a class="mm-item" [attr.href]="link.href">
        <span [class]="link.tile ? 'mm-tile mm-tile--' + link.tile : 'mm-tile'">
          @if (link.icon) {
            <img alt="" loading="lazy" [src]="link.icon" [attr.width]="link.iconSize ?? 18" [attr.height]="link.iconSize ?? 18" />
          }
        </span>
        <span class="mm-text">
          <span class="mm-name">{{ link.name }}@if (link.badge) {<span [class]="'mm-badge mm-badge--' + (link.badgeKind ?? 'new')">{{ link.badge }}</span>}</span>
          @if (link.description) {
            <span class="mm-desc">{{ link.description }}</span>
          }
        </span>
      </a>
    </ng-template>
  `,
  imports: [NgTemplateOutlet]
})
export class SiteMegaMenuComponent {
  readonly item = input.required<SiteNavItem>();
  readonly expanded = input(false);

  private readonly open = signal<ReadonlySet<string>>(new Set());

  isOpen(key: string): boolean {
    return this.open().has(key);
  }

  toggle(key: string) {
    if (this.expanded()) return;
    this.open.update(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }
}

