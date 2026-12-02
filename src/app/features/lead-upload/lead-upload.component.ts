import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-lead-upload',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './lead-upload.component.html',
  styleUrl: './lead-upload.component.scss'
})
export class LeadUploadComponent {}
