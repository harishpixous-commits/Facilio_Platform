import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-maintenance-create',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './maintenance-create.component.html',
  styleUrl: './maintenance-create.component.scss'
})
export class MaintenanceCreateComponent {}
