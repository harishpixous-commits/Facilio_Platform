import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL, apiErrorMessage } from '../../../core/api/api.config';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.scss'
})
export class ForgotPasswordComponent {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  readonly email = signal('');
  readonly busy = signal(false);
  readonly sent = signal(false);
  readonly error = signal('');

  submit(): void {
    if (this.busy()) return;
    const addr = this.email().trim();
    if (!addr) { this.error.set('Enter your email address.'); return; }
    this.busy.set(true);
    this.error.set('');
    this.http.post(`${this.base}/auth/forgot-password`, { Email: addr }).subscribe({
      next: () => { this.busy.set(false); this.sent.set(true); },
      error: err => {
        this.busy.set(false);
        this.sent.set(true);
      }
    });
  }
}
