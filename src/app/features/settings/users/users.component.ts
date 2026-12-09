import { Component, DestroyRef, inject, signal, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api.config';
import { relativeTime, titleCase } from '../../../core/format/format';
import { SettingsApi, UserListItem } from '../settings.api';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss'
})
export class UsersComponent implements OnInit {
  private readonly api = inject(SettingsApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly relative = relativeTime;
  readonly titleCase = titleCase;

  loading = signal(true);
  error = signal('');
  users = signal<UserListItem[]>([]);

  private readonly reload$ = new Subject<void>();

  ngOnInit() {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return this.api.users({}).pipe(
          catchError(err => { this.error.set(apiErrorMessage(err)); return of(null); })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(result => {
      this.loading.set(false);
      if (result) this.users.set(result.Items);
    });
    this.reload();
  }

  reload() { this.reload$.next(); }

  statusClass(s: string): string {
    return ({ active: 'st-active', invited: 'st-invited', disabled: 'st-disabled' } as Record<string, string>)[s] || '';
  }
}
