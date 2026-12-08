import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { apiErrorMessage } from '../../../core/api/api.config';
import { SessionService } from '../../../core/auth/session.service';
import {
  CATEGORY_LABELS, DIGEST_LABELS, DigestFrequency, NotificationPreference, NotificationsApi
} from '../../../core/notifications/notifications.api';

type ChannelKey = 'Email' | 'Sms' | 'Push' | 'InApp';

@Component({
  selector: 'app-channels',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './channels.component.html',
  styleUrl: './channels.component.scss'
})
export class ChannelsComponent {
  private readonly api = inject(NotificationsApi);
  private readonly session = inject(SessionService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly savingDigest = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly preferences = signal<NotificationPreference[]>([]);
  readonly digest = signal<DigestFrequency>('realtime');

  readonly digests = Object.keys(DIGEST_LABELS) as DigestFrequency[];
  readonly categories = computed(() =>
    this.preferences().map(p => ({ ...p, Label: CATEGORY_LABELS[p.Category] ?? p.Category })));
  /** Everyone sets their own channels (UI spec 3.29: "users for own"). */
  readonly canEdit = computed(() => this.session.can('notifications.view'));

  constructor() {
    forkJoin({
      preferences: this.api.preferences(),
      setting: this.api.setting()
    }).pipe(catchError(err => {
      this.error.set(apiErrorMessage(err, 'Could not load notification settings.'));
      return of(null);
    })).subscribe(result => {
      this.loading.set(false);
      if (!result) return;
      this.preferences.set(result.preferences.map(p => ({ ...p })));
      this.digest.set(result.setting?.Digest ?? 'realtime');
    });
  }

  toggle(row: NotificationPreference, channel: ChannelKey): void {
    if (!this.canEdit()) return;
    this.preferences.update(rows => rows.map(p =>
      p.Category === row.Category ? { ...p, [channel]: !p[channel] } : p));
    this.notice.set('');
  }

  save(): void {
    if (!this.canEdit() || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.api.savePreferences(this.preferences()).subscribe({
      next: rows => {
        this.saving.set(false);
        this.preferences.set(rows.map(p => ({ ...p })));
        this.notice.set('Channel preferences saved.');
      },
      error: err => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(err, 'Could not save channel preferences.'));
      }
    });
  }

  saveDigest(value: string): void {
    if (!this.canEdit()) return;
    const digest = value as DigestFrequency;
    this.savingDigest.set(true);
    this.error.set('');
    this.notice.set('');
    this.api.saveDigest(digest).subscribe({
      next: setting => {
        this.savingDigest.set(false);
        this.digest.set(setting.Digest ?? digest);
        this.notice.set(`Digest frequency set to ${DIGEST_LABELS[setting.Digest ?? digest].toLowerCase()}.`);
      },
      error: err => {
        this.savingDigest.set(false);
        this.error.set(apiErrorMessage(err, 'Could not save the digest frequency.'));
      }
    });
  }
}
