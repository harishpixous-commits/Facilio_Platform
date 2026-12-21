import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL, apiErrorMessage } from '../../../core/api/api.config';

interface OnboardingData {
  orgName: string; timeZone: string; currency: string;
  buildingName: string; buildingType: string; address: string; floors: string; area: string;
  spacesCount: string; parkingSlots: string;
  adminName: string; adminEmail: string; adminPhone: string;
  techCount: string; accountantName: string;
  billingCycle: string; gstNumber: string;
  maintenanceSLA: string; preventivePlan: boolean;
  ready: boolean;
}

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './onboarding.component.html',
  styleUrl: './onboarding.component.scss'
})
export class OnboardingComponent {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private readonly router = inject(Router);

  readonly step = signal(1);
  readonly totalSteps = 7;
  readonly busy = signal(false);
  readonly error = signal('');

  readonly data = signal<OnboardingData>({
    orgName: '', timeZone: 'Asia/Kolkata', currency: 'INR',
    buildingName: '', buildingType: 'Commercial', address: '', floors: '', area: '',
    spacesCount: '', parkingSlots: '',
    adminName: '', adminEmail: '', adminPhone: '',
    techCount: '1', accountantName: '',
    billingCycle: 'Monthly', gstNumber: '',
    maintenanceSLA: '24', preventivePlan: true,
    ready: false
  });

  readonly steps = [
    { title: 'Organisation details', desc: 'Tell us about your organisation to get started' },
    { title: 'First building', desc: 'Add your first building to the system' },
    { title: 'Spaces and parking', desc: 'Configure the spaces and parking in your building' },
    { title: 'Team members', desc: 'Add the people who will use the system' },
    { title: 'Billing and finance', desc: 'Set up your billing cycle and tax information' },
    { title: 'Maintenance', desc: 'Configure SLA targets and preventive plans' },
    { title: 'Review and launch', desc: 'Check your setup and go live' }
  ];

  get progress(): number { return Math.round((this.step() / this.totalSteps) * 100); }
  get currentStep() { return this.steps[this.step() - 1]; }
  get canGoBack(): boolean { return this.step() > 1; }

  update(field: keyof OnboardingData, value: string | boolean): void {
    this.data.update(d => ({ ...d, [field]: value }));
  }

  next(): void {
    if (this.step() < this.totalSteps) {
      this.step.update(s => s + 1);
      this.error.set('');
    } else {
      this.finish();
    }
  }

  back(): void {
    if (this.step() > 1) this.step.update(s => s - 1);
  }

  skip(): void { this.next(); }

  finish(): void {
    this.busy.set(true);
    this.error.set('');
    this.http.post(`${this.base}/auth/onboarding`, this.data()).subscribe({
      next: () => { this.busy.set(false); void this.router.navigate(['/app']); },
      error: err => {
        this.busy.set(false);
        this.error.set(apiErrorMessage(err, 'Could not save your setup. You can continue to the dashboard and configure later.'));
      }
    });
  }
}
