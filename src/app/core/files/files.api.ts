import { HttpClient, HttpEvent, HttpEventType } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map } from 'rxjs';
import { API_BASE_URL } from '../api/api.config';

/** Result of POST /api/v1/files (PascalCase JSON). */
export interface UploadedFile { Id: string; Filename: string; MimeType: string; SizeBytes: number; Url: string; }

export const ACCEPT_IMAGES = 'image/png,image/jpeg,image/webp,image/gif';
export const ACCEPT_DOCUMENTS = ACCEPT_IMAGES + ',application/pdf,.docx,.xlsx,.csv,.txt';
export const MAX_UPLOAD_MB = 15;

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Uploads: one file per call; the server checks type and size again. */
@Injectable({ providedIn: 'root' })
export class FilesApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  /** Rejects obviously wrong files before sending them. */
  check(file: File, imagesOnly = false): string | null {
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `Files can be up to ${MAX_UPLOAD_MB} MB.`;
    if (imagesOnly && !file.type.startsWith('image/')) return 'Choose an image (PNG, JPG or WEBP).';
    return null;
  }

  upload(file: File): Observable<UploadedFile> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<UploadedFile>(`${this.base}/files`, form);
  }

  /** Upload with progress (0–100) followed by the stored file. */
  uploadWithProgress(file: File): Observable<{ progress: number; file?: UploadedFile }> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<UploadedFile>(`${this.base}/files`, form, { reportProgress: true, observe: 'events' }).pipe(
      filter((e: HttpEvent<UploadedFile>) => e.type === HttpEventType.UploadProgress || e.type === HttpEventType.Response),
      map(e => e.type === HttpEventType.Response
        ? { progress: 100, file: e.body ?? undefined }
        : { progress: e.type === HttpEventType.UploadProgress && e.total ? Math.round(100 * e.loaded / e.total) : 0 })
    );
  }

  freshUrl(id: string): Observable<string> {
    return this.http.get<{ Url: string }>(`${this.base}/files/${id}/url`).pipe(map(r => r.Url));
  }
}
