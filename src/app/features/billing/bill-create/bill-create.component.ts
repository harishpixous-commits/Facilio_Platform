import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-bill-create',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './bill-create.component.html',
  styleUrl: './bill-create.component.scss'
})
export class BillCreateComponent {}
