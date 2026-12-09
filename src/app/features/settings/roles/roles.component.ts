import { Component, DestroyRef, inject, signal, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api.config';
import { formatNumber, titleCase } from '../../../core/format/format';
import { SettingsApi, RoleItem } from '../settings.api';

@Component({
  selector: 'app-roles',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './roles.component.html',
  styleUrl: '../users/users.component.scss'
})
export class RolesComponent implements OnInit {
  private readonly api = inject(SettingsApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly fmtNumber = formatNumber;
  readonly titleCase = titleCase;

  loading = signal(true);
  error = signal('');
  roles = signal<RoleItem[]>([]);

  private readonly reload$ = new Subject<void>();

  ngOnInit() {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return this.api.roles().pipe(
          catchError(err => { this.error.set(apiErrorMessage(err)); return of([]); })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(result => {
      this.loading.set(false);
      this.roles.set(result);
    });
    this.reload();
  }

  reload() { this.reload$.next(); }
}
