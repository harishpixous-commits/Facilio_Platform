import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-maintenance-create',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="page-stub">
      <h1>Maintenance Create</h1>
      <p>Building this page...</p>
    </div>
  `,
  styles: [`
    .page-stub {
      padding: 40px;
      text-align: center;
      color: #6b7280;
    }
  `]
})
export class MaintenanceCreateComponent {}
