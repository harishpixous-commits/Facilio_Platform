import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../api/api.config';

/** Shapes of /api/v1/ai/* (PascalCase JSON). */
export interface AiFact { Label: string; Value: string; }

export interface AiAnswer {
  Answer: string;
  ToolsUsed: string[];
  Facts: AiFact[];
  SuggestedAction: string | null;
  Link: string | null;
}

export interface AiInsight {
  Id: string;
  Module: string;
  Title: string;
  Detail: string;
  ActionLink: string | null;
  GeneratedAt: string;
}

@Injectable({ providedIn: 'root' })
export class AiApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  suggestions(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/ai/suggestions`);
  }

  ask(question: string): Observable<AiAnswer> {
    return this.http.post<AiAnswer>(`${this.base}/ai/ask`, { Question: question });
  }

  insights(module?: string): Observable<AiInsight[]> {
    const url = module ? `${this.base}/ai/insights?module=${encodeURIComponent(module)}` : `${this.base}/ai/insights`;
    return this.http.get<AiInsight[]>(url);
  }
}
