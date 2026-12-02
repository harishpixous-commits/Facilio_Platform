import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-allocate',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './allocate.component.html',
  styleUrl: './allocate.component.scss'
})
export class AllocateComponent {}
