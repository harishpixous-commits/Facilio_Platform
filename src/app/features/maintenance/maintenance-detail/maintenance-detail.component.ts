import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-maintenance-detail',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './maintenance-detail.component.html',
  styleUrl: './maintenance-detail.component.scss'
})
export class MaintenanceDetailComponent {}
