import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api.config';

interface UploadResult { Imported: number; Skipped: number; Errors: string[]; }

@Component({
  selector: 'app-contact-upload',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './contact-upload.component.html',
  styleUrl: './contact-upload.component.scss'
})
export class ContactUploadComponent {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private readonly destroyRef = inject(DestroyRef);

  uploading = signal(false);
  result = signal<UploadResult | null>(null);
  error = signal('');
  fileName = signal('');
  dragOver = signal(false);

  onDragOver(e: DragEvent): void { e.preventDefault(); this.dragOver.set(true); }
  onDragLeave(): void { this.dragOver.set(false); }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragOver.set(false);
    const file = e.dataTransfer?.files[0];
    if (file) this.upload(file);
  }

  onFileSelect(e: Event): void {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.upload(file);
    input.value = '';
  }

  private upload(file: File): void {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['csv', 'xlsx', 'xls'].includes(ext)) {
      this.error.set('Please upload a CSV or Excel file');
      return;
    }

    this.uploading.set(true);
    this.error.set('');
    this.result.set(null);
    this.fileName.set(file.name);

    const form = new FormData();
    form.append('file', file);

    this.http.post<UploadResult>(`${this.base}/contacts/upload`, form).pipe(
      catchError(err => {
        this.error.set(err.error?.Message ?? 'Upload failed');
        return of(null);
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(res => {
      this.uploading.set(false);
      if (res) this.result.set(res);
    });
  }
}
