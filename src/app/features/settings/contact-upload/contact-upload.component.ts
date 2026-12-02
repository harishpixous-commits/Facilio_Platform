import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-contact-upload',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './contact-upload.component.html',
  styleUrl: './contact-upload.component.scss'
})
export class ContactUploadComponent {}
