import { Component, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SessionService } from '../../../core/auth/session.service';

/** Shown when a signed-in user opens a page their role does not include. */
@Component({
  selector: 'app-no-access',
  standalone: true,
  imports: [RouterModule],
  template: `
    <div class="no-access">
      <i class="pi pi-lock"></i>
      <h1>You don't have access to this page</h1>
      <p>Your role{{ session.primaryRole() ? ' (' + session.primaryRole() + ')' : '' }} does not include it. Ask an Owner or Admin if you need it.</p>
      <a class="btn" routerLink="/app">Go to the dashboard</a>
    </div>
  `,
  styles: [`
    .no-access { max-width: 460px; margin: 80px auto; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    i { font-size: 34px; color: #6b7280; }
    h1 { font-size: 20px; font-weight: 700; margin: 6px 0 0; color: #111827; }
    p { color: #6b7280; font-size: 14px; margin: 0 0 8px; }
    .btn { padding: 9px 18px; border-radius: 8px; background: #0e3aab; color: #fff; text-decoration: none; font-weight: 600; font-size: 14px; }
  `]
})
export class NoAccessComponent {
  readonly session = inject(SessionService);
}
