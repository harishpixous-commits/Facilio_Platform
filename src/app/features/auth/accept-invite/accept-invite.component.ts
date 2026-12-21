import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL, apiErrorMessage } from '../../../core/api/api.config';

interface InviteInfo {
  OrgName: string;
  Role: string;
  Building: string;
  Email: string;
  FullName: string;
}

@Component({
  selector: 'app-accept-invite',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './accept-invite.component.html',
  styleUrl: './accept-invite.component.scss'
})
export class AcceptInviteComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly token = signal('');
  readonly invite = signal<InviteInfo | null>(null);
  readonly loading = signal(true);
  readonly expired = signal(false);

  readonly fullName = signal('');
  readonly password = signal('');
  readonly confirmPassword = signal('');
  readonly accepted = signal(false);
  readonly showPassword = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly done = signal(false);

  ngOnInit(): void {
    const t = this.route.snapshot.queryParamMap.get('token') ?? this.route.snapshot.paramMap.get('token') ?? '';
    this.token.set(t);
    if (!t) { this.loading.set(false); this.expired.set(true); return; }
    this.http.get<InviteInfo>(`${this.base}/auth/invite/${t}`).subscribe({
      next: info => { this.invite.set(info); this.fullName.set(info.FullName || ''); this.loading.set(false); },
      error: () => { this.loading.set(false); this.expired.set(true); }
    });
  }

  submit(): void {
    if (this.busy()) return;
    if (!this.fullName().trim()) { this.error.set('Enter your full name.'); return; }
    if (this.password().length < 10) { this.error.set('Password must be at least 10 characters.'); return; }
    if (this.password() !== this.confirmPassword()) { this.error.set('Passwords do not match.'); return; }
    if (!this.accepted()) { this.error.set('Accept the terms and conditions.'); return; }

    this.busy.set(true);
    this.error.set('');
    this.http.post(`${this.base}/auth/accept-invite`, {
      Token: this.token(),
      FullName: this.fullName().trim(),
      Password: this.password()
    }).subscribe({
      next: () => { this.busy.set(false); this.done.set(true); },
      error: err => { this.busy.set(false); this.error.set(apiErrorMessage(err, 'Could not create account. The invite link may have expired.')); }
    });
  }
}
