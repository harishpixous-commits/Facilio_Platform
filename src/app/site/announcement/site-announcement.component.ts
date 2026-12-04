import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SiteAnnouncement } from '../data/site.models';

/** The bar above the header (Settings > Site content > Announcement). */
@Component({
  selector: 'site-announcement',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './site-announcement.component.scss',
  template: `
    <aside class="evb" aria-label="Announcement">
      <div class="evb__wrap">
        <p class="evb__copy">
          @if (announcement().title) {
            <span class="evb__title">{{ announcement().title }}</span>
          }
          {{ announcement().text }}
        </p>
        @if (announcement().href) {
          <a class="evb__cta" [attr.href]="announcement().href">{{ announcement().ctaLabel || 'Learn more' }}</a>
        }
      </div>
    </aside>
  `
})
export class SiteAnnouncementComponent {
  readonly announcement = input.required<SiteAnnouncement>();
}
