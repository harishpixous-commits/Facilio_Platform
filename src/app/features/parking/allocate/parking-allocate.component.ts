import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-parking-allocate',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './parking-allocate.component.html',
  styleUrl: './parking-allocate.component.scss'
})
export class ParkingAllocateComponent {}
