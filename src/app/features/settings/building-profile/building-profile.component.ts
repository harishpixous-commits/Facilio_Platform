import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-building-profile',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './building-profile.component.html',
  styleUrl: './building-profile.component.scss'
})
export class BuildingProfileComponent {}
