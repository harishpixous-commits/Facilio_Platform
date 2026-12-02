import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-spaces-config',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './spaces-config.component.html',
  styleUrl: './spaces-config.component.scss'
})
export class SpacesConfigComponent {}
