import { Component, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

interface ProviderOption {
  id: string;
  name: string;
  models: string[];
  note: string;
}

export interface AiAgentConfig {
  provider: string;
  model: string;
  temperature: number;
  systemPrompt: string;
  baseUrl: string;
  enabled: boolean;
  monthlyCap: number;
}

export const AI_PROVIDERS: ProviderOption[] = [
  { id: 'openai', name: 'OpenAI', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'], note: 'Server key: Ai:ApiKey' },
  { id: 'anthropic', name: 'Anthropic Claude', models: ['claude-sonnet-4-5', 'claude-haiku-4-5'], note: 'Server key: Ai:ApiKey' },
  { id: 'gemini', name: 'Google Gemini', models: ['gemini-2.5-flash', 'gemini-2.5-pro'], note: 'Server key: Ai:ApiKey' },
  { id: 'azure', name: 'Azure OpenAI', models: ['gpt-4o-mini', 'gpt-4o'], note: 'Needs Ai:BaseUrl + Ai:ApiVersion' },
  { id: 'openrouter', name: 'OpenRouter', models: ['openai/gpt-4o-mini', 'anthropic/claude-sonnet-4.5'], note: 'Server key: Ai:ApiKey' },
  { id: 'bedrock', name: 'AWS Bedrock', models: ['anthropic.claude-sonnet-4-5', 'amazon.nova-lite'], note: 'Uses the task IAM role' },
  { id: 'ollama', name: 'Local (Ollama)', models: ['llama3.1', 'qwen2.5'], note: 'Ai:BaseUrl=http://127.0.0.1:11434' },
  { id: 'freebuff', name: 'Freebuff', models: ['gpt-4o-mini'], note: 'Default endpoint' }
];

const STORAGE_KEY = 'facilio.ai.agent';

const DEFAULT_CONFIG: AiAgentConfig = {
  provider: 'openai',
  model: 'gpt-4o-mini',
  temperature: 0,
  systemPrompt:
    'You are Facilio AI. Answer only from the supplied facility facts. One short paragraph, Indian rupees.',
  baseUrl: '',
  enabled: true,
  monthlyCap: 2000
};

@Component({
  selector: 'app-ai-agent',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <section class="ai-admin">
      <header class="page-head">
        <div>
          <h1>AI agent</h1>
          <p>Configure the assistant behind the landing chat, the console and the API.</p>
        </div>
        <a class="btn" routerLink="/app/settings">Back to settings</a>
      </header>

      <div class="status" [class.on]="config().enabled">
        <span class="dot"></span>
        {{ config().enabled ? 'Assistant is live' : 'Assistant is paused' }}
        <button class="link" (click)="toggle()">{{ config().enabled ? 'Pause' : 'Enable' }}</button>
      </div>

      <div class="grid">
        <label>
          <span>Provider</span>
          <select [ngModel]="config().provider" (ngModelChange)="onProvider($event)">
            @for (provider of providers; track provider.id) {
              <option [value]="provider.id">{{ provider.name }}</option>
            }
          </select>
          <small>{{ activeProvider().note }} — the key stays on the server, never in the browser.</small>
        </label>

        <label>
          <span>Model</span>
          <select [ngModel]="config().model" (ngModelChange)="patch('model', $event)">
            @for (model of activeProvider().models; track model) {
              <option [value]="model">{{ model }}</option>
            }
          </select>
        </label>

        <label>
          <span>Temperature</span>
          <input type="number" min="0" max="1" step="0.1"
                 [ngModel]="config().temperature" (ngModelChange)="patch('temperature', +$event)" />
          <small>0 keeps answers grounded in the supplied facts.</small>
        </label>

        <label>
          <span>Monthly cap (₹)</span>
          <input type="number" min="0" step="100"
                 [ngModel]="config().monthlyCap" (ngModelChange)="patch('monthlyCap', +$event)" />
          <small>Answers stop calling the provider once the cap is reached.</small>
        </label>

        <label class="wide">
          <span>Base URL (optional)</span>
          <input type="text" placeholder="https://api.openai.com/v1"
                 [ngModel]="config().baseUrl" (ngModelChange)="patch('baseUrl', $event)" />
          <small>Needed for Azure OpenAI, Ollama or a gateway. Leave blank for the provider default.</small>
        </label>

        <label class="wide">
          <span>System prompt</span>
          <textarea rows="4" [ngModel]="config().systemPrompt"
                    (ngModelChange)="patch('systemPrompt', $event)"></textarea>
        </label>
      </div>

      <div class="actions">
        <button class="btn primary" (click)="save()">Save configuration</button>
        <button class="btn" (click)="reset()">Reset to defaults</button>
        <span class="saved" *ngIf="savedMessage()">{{ savedMessage() }}</span>
      </div>

      <div class="providers">
        <h2>Supported providers</h2>
        <p>
          The API picks the provider from <code>Ai:Provider</code> and reads the key from
          <code>Ai:ApiKey</code> in configuration or the environment. The same contract covers
          OpenAI, Anthropic, Gemini, Azure OpenAI, OpenRouter, AWS Bedrock, a local Ollama model and
          the Freebuff endpoint, so switching providers never changes a call site.
        </p>
        <ul>
          @for (provider of providers; track provider.id) {
            <li><strong>{{ provider.name }}</strong><span>{{ provider.note }}</span></li>
          }
        </ul>
      </div>
    </section>
  `,
  styles: [`
    .ai-admin { padding: 28px 32px 60px; max-width: 1080px; color: #0a0a0a; }
    .page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; margin-bottom: 22px; }
    .page-head h1 { margin: 0 0 6px; font-size: 26px; font-weight: 600; letter-spacing: -0.02em; }
    .page-head p { margin: 0; color: #737373; font-size: 14px; }
    .status { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border: 1px solid #e5e5e5; border-radius: 10px; background: #fafafa; font-size: 14px; margin-bottom: 22px; }
    .status.on { border-color: #cfe6d6; background: #f2faf5; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: #b0b0b0; }
    .status.on .dot { background: #2e9e5b; }
    .link { margin-left: auto; background: none; border: 0; color: #352366; font-weight: 600; cursor: pointer; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px 20px; }
    label { display: grid; gap: 6px; font-size: 13px; color: #404040; }
    label.wide { grid-column: 1 / -1; }
    label span { font-weight: 600; }
    input, select, textarea { padding: 10px 12px; border: 1px solid #e0ddd5; border-radius: 8px; font-size: 14px; font-family: inherit; background: #fff; }
    small { color: #8a8a8a; font-size: 12px; }
    .actions { display: flex; align-items: center; gap: 12px; margin: 22px 0 30px; }
    .btn { padding: 10px 16px; border: 1px solid #dcd8cd; background: #fff; border-radius: 8px; font-size: 14px; cursor: pointer; }
    .btn.primary { background: #0a0a0a; color: #fff; border-color: #0a0a0a; }
    .saved { color: #2e9e5b; font-size: 13px; }
    .providers { border-top: 1px solid #eee; padding-top: 22px; }
    .providers h2 { margin: 0 0 8px; font-size: 17px; font-weight: 600; }
    .providers p { margin: 0 0 14px; color: #525252; font-size: 14px; line-height: 1.6; }
    code { background: #f4f2ec; padding: 2px 6px; border-radius: 4px; font-size: 12.5px; }
    .providers ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px 20px; }
    .providers li { display: grid; gap: 2px; padding: 10px 12px; border: 1px solid #eeece5; border-radius: 8px; }
    .providers li strong { font-size: 13.5px; }
    .providers li span { font-size: 12px; color: #8a8a8a; }
    @media (max-width: 760px) { .grid, .providers ul { grid-template-columns: 1fr; } }
  `]
})
export class AiAgentComponent implements OnInit {
  providers = AI_PROVIDERS;
  config = signal<AiAgentConfig>(DEFAULT_CONFIG);
  savedMessage = signal('');

  ngOnInit() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        this.config.set({ ...DEFAULT_CONFIG, ...JSON.parse(stored) });
      } catch {
        this.config.set(DEFAULT_CONFIG);
      }
    }
  }

  activeProvider(): ProviderOption {
    return this.providers.find(p => p.id === this.config().provider) ?? this.providers[0];
  }

  onProvider(provider: string) {
    const option = this.providers.find(p => p.id === provider) ?? this.providers[0];
    this.config.update(config => ({ ...config, provider, model: option.models[0] }));
  }

  patch<K extends keyof AiAgentConfig>(key: K, value: AiAgentConfig[K]) {
    this.config.update(config => ({ ...config, [key]: value }));
  }

  toggle() {
    this.config.update(config => ({ ...config, enabled: !config.enabled }));
  }

  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.config()));
    this.savedMessage.set('Saved. The API reads provider and key from server configuration.');
    setTimeout(() => this.savedMessage.set(''), 4000);
  }

  reset() {
    this.config.set(DEFAULT_CONFIG);
    localStorage.removeItem(STORAGE_KEY);
    this.savedMessage.set('Reset to defaults.');
    setTimeout(() => this.savedMessage.set(''), 3000);
  }
}
