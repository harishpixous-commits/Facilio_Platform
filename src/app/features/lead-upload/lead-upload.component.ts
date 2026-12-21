import { Component, inject, signal, computed } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { API_BASE_URL, apiErrorMessage } from '../../core/api/api.config';

interface UploadedLead {
  Id: string;
  ContactName: string;
  Designation: string | null;
  CompanyName: string | null;
  Source: string;
  AiStatus: string;
  Recommendation: string | null;
  Email: string | null;
  Phone: string | null;
  CreatedAt: string;
}

@Component({
  selector: 'app-lead-upload',
  standalone: true,
  imports: [RouterModule, DatePipe],
  templateUrl: './lead-upload.component.html',
  styleUrl: './lead-upload.component.scss'
})
export class LeadUploadComponent {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private readonly router = inject(Router);

  readonly uploading = signal(false);
  readonly uploadError = signal('');
  readonly uploadProgress = signal(0);
  readonly dragOver = signal(false);

  readonly leads = signal<UploadedLead[]>([]);
  readonly selected = signal<Set<string>>(new Set());
  readonly sourceFilter = signal('');
  readonly statusFilter = signal('');
  readonly busy = signal(false);
  readonly actionError = signal('');

  readonly filteredLeads = computed(() => {
    let list = this.leads();
    const src = this.sourceFilter();
    const st = this.statusFilter();
    if (src) list = list.filter(l => l.Source === src);
    if (st) list = list.filter(l => l.AiStatus === st);
    return list;
  });

  readonly allChecked = computed(() => {
    const f = this.filteredLeads();
    if (f.length === 0) return false;
    const sel = this.selected();
    return f.every(l => sel.has(l.Id));
  });

  readonly selectedCount = computed(() => this.selected().size);

  statusClass(status: string): string {
    const map: Record<string, string> = {
      ready: 'st-ready', duplicate: 'st-dup', 'needs_verification': 'st-verify',
      processed: 'st-active', error: 'st-dup'
    };
    return map[status] ?? 'st-verify';
  }

  statusLabel(status: string): string {
    const map: Record<string, string> = {
      ready: 'Ready', duplicate: 'Duplicate found', needs_verification: 'Needs verification',
      processed: 'Processed', error: 'Error'
    };
    return map[status] ?? status;
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  onDragLeave(): void {
    this.dragOver.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    const files = event.dataTransfer?.files;
    if (files?.length) this.uploadFiles(files);
  }

  onFileSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) this.uploadFiles(input.files);
    input.value = '';
  }

  private uploadFiles(files: FileList): void {
    if (this.uploading()) return;
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append('files', files[i]);
    }
    this.uploading.set(true);
    this.uploadError.set('');
    this.uploadProgress.set(10);

    const progressInterval = setInterval(() => {
      const p = this.uploadProgress();
      if (p < 90) this.uploadProgress.set(p + 10);
    }, 400);

    this.http.post<UploadedLead[]>(`${this.base}/crm/leads/upload`, formData).subscribe({
      next: results => {
        clearInterval(progressInterval);
        this.uploadProgress.set(100);
        this.leads.update(existing => [...results, ...existing]);
        setTimeout(() => { this.uploading.set(false); this.uploadProgress.set(0); }, 600);
      },
      error: err => {
        clearInterval(progressInterval);
        this.uploading.set(false);
        this.uploadProgress.set(0);
        this.uploadError.set(apiErrorMessage(err, 'Upload failed. Try again.'));
      }
    });
  }

  toggleAll(): void {
    const filtered = this.filteredLeads();
    if (this.allChecked()) {
      this.selected.set(new Set());
    } else {
      this.selected.set(new Set(filtered.map(l => l.Id)));
    }
  }

  toggleOne(id: string): void {
    this.selected.update(s => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  clearSelection(): void {
    this.selected.set(new Set());
  }

  markAsLead(): void {
    const ids = [...this.selected()];
    if (!ids.length || this.busy()) return;
    this.busy.set(true);
    this.actionError.set('');
    this.http.post(`${this.base}/crm/leads/upload/mark`, { Ids: ids }).subscribe({
      next: () => {
        this.leads.update(list => list.filter(l => !this.selected().has(l.Id)));
        this.selected.set(new Set());
        this.busy.set(false);
      },
      error: err => {
        this.busy.set(false);
        this.actionError.set(apiErrorMessage(err, 'Could not mark as leads.'));
      }
    });
  }

  removeSelected(): void {
    const ids = [...this.selected()];
    if (!ids.length || this.busy()) return;
    this.busy.set(true);
    this.actionError.set('');
    this.http.post(`${this.base}/crm/leads/upload/remove`, { Ids: ids }).subscribe({
      next: () => {
        this.leads.update(list => list.filter(l => !this.selected().has(l.Id)));
        this.selected.set(new Set());
        this.busy.set(false);
      },
      error: err => {
        this.busy.set(false);
        this.actionError.set(apiErrorMessage(err, 'Could not remove items.'));
      }
    });
  }

  review(lead: UploadedLead): void {
    void this.router.navigate(['/app/business-hub'], { queryParams: { q: lead.ContactName } });
  }

  onSourceChange(event: Event): void {
    this.sourceFilter.set((event.target as HTMLSelectElement).value);
  }

  onStatusChange(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value);
  }
}
