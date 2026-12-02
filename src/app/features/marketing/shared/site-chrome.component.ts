import { Component, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AiChatService, ChatMessage } from '../landing/ai-chat.service';

interface Suggestion {
  title: string;
  text: string;
  link: string;
}

@Component({
  selector: 'app-site-chrome',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './site-chrome.component.html',
  styleUrl: './site-chrome.component.scss'
})
export class SiteChromeComponent implements OnInit {
  bannerVisible = signal(true);
  cookiesVisible = signal(true);
  assistantOpen = signal(false);
  mobileNavOpen = signal(false);

  platformOpen = signal(false);
  resourcesOpen = signal(false);
  companyOpen = signal(false);

  question = signal('');
  messages = signal<ChatMessage[]>([]);
  thinking = signal(false);

  suggestions: Suggestion[] = [
    { title: 'Connected CMMS', text: 'Maintenance & work orders', link: '/platform/cmms' },
    { title: 'Connected Buildings', text: 'Energy & sustainability', link: '/platform/buildings' },
    { title: 'Connected Refrigeration', text: 'Retail cold chain', link: '/platform/refrigeration' },
    { title: 'Atom AI Suite', text: 'AI agents for facility ops', link: '/platform/atom' }
  ];

  constructor(private chat: AiChatService) {}

  ngOnInit() {
    if (localStorage.getItem('facilio.cookies') === 'accepted') this.cookiesVisible.set(false);
  }

  acceptCookies() {
    localStorage.setItem('facilio.cookies', 'accepted');
    this.cookiesVisible.set(false);
  }

  ask(text?: string) {
    const message = (text ?? this.question()).trim();
    if (!message || this.thinking()) return;

    this.question.set('');
    this.assistantOpen.set(true);
    this.messages.update(list => [...list, { role: 'user', text: message }]);
    this.thinking.set(true);

    this.chat.ask(message).then(answer => {
      this.messages.update(list => [...list, { role: 'assistant', text: answer }]);
      this.thinking.set(false);
    });
  }

  resetChat() {
    this.messages.set([]);
    this.chat.reset();
  }

  toggleMenu(menu: 'platform' | 'resources' | 'company') {
    this.platformOpen.set(menu === 'platform' ? !this.platformOpen() : false);
    this.resourcesOpen.set(menu === 'resources' ? !this.resourcesOpen() : false);
    this.companyOpen.set(menu === 'company' ? !this.companyOpen() : false);
  }
}
