// Copyright 2024 Google LLC

// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at

//     https://www.apache.org/licenses/LICENSE-2.0

// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { JournalEntries, JournalVolume } from './journal-entries';
import { JournalComponent } from './journal.component';
import { ColorfulTextComponent } from './colorful-text.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [JournalComponent, FormsModule, ColorfulTextComponent],
  template: `
    <header class="site_header">
      <button type="button" class="brand_link" (click)="selected_journal.set('')">
        Citadel Academy
      </button>
      <nav class="site_nav" aria-label="Primary">
        <a href="#volumes" (click)="goHome($event)">Journals</a>
        <a href="https://citadel-oracle.streamlit.app/" target="_blank" rel="noopener noreferrer">Citadel Oracle</a>
        <a href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer">AI Studio</a>
        <a href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">Cloudflare</a>
      </nav>
    </header>

    <main class="page_main">
      @if (selected_journal() !== '') {
        <app-journal [selected_journal]="selected_journal()" [goBack]="goBack()" [logout]="logoutFn()" />
      } @else {
        <div class="heading">
          <h1><app-colorful-text text="Thought Journal" /></h1>
          <p><app-colorful-text text="In the stillness between signal and soul, every thought becomes light. Here, quiet words keep watch over the journey — and memory, faithfully kept, becomes wisdom." /></p>
        </div>

        <div class="gemini_api_key">
          <label for="api_key">Private Sanctuary</label>
          <p>Inscribe your personal pass below to open the Thought Journal and awaken living reflection.</p>
          <p class="api_key_help">Seeking a guiding spark? Visit the <a href="https://citadel-oracle.streamlit.app/" target="_blank" rel="noopener noreferrer">Citadel Oracle</a> in a new tab.</p>
          <input id="api_key" type="password" name="api_key" [(ngModel)]="api_key" (ngModelChange)="pass_hint.set(false)" placeholder="••••••••" />
          @if (pass_hint()) {
            <p class="pass_hint">Please enter your personal pass above to open a chronicle.</p>
          }
          @if (auth_error()) {
            <p class="pass_hint auth_error">{{ auth_error() }}</p>
          }
        </div>

        <p id="volumes" class="helper_text">Once entered, choose one of the chronicle volumes below:</p>

        <div class="journals">
          @for (journal of journals; track journal.id) {
            <button type="button" class="journal_card" (click)="select_journal(journal.id)">
              <div class="journal_cover">
                <img [src]="journal.image" [alt]="journal.imageAlt" loading="lazy" />
              </div>
              <div class="journal_body">
                <h2>{{ journal.title }}</h2>
                <p>{{ journal.subtitle }}</p>
              </div>
            </button>
          }
        </div>
      }
    </main>

    <footer class="site_footer">
      <span>© 2026 Citadel Academy • Private Sanctuary • Cloudflare</span>
    </footer>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      max-width: 760px;
      margin: 0 auto;
      padding: 0 16px;
      color: #f1f5f9;
    }
    .site_header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      padding: 12px 2px;
      border-bottom: 1px solid #1e293b;
      margin-bottom: 14px;
    }
    .brand_link {
      background: none;
      border: 0;
      padding: 0;
      color: #f8fafc;
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.04em;
      cursor: pointer;
    }
    .brand_link:hover { color: #22d3ee; }
    .site_nav {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      font-size: 12px;
    }
    .site_nav a {
      color: #94a3b8;
      text-decoration: none;
    }
    .site_nav a:hover { color: #22d3ee; }
    .page_main { flex: 1; }
    .heading {
      text-align: center;
      margin-bottom: 10px;
    }
    .heading h1 {
      font-size: 22px;
      margin: 4px 0;
      color: #f8fafc;
    }
    .heading p {
      font-size: 13px;
      color: #94a3b8;
      margin: 4px 0;
      font-style: italic;
    }
    .helper_text {
      font-size: 13px;
      color: #94a3b8;
      margin: 16px 0 8px;
      text-align: center;
    }
    .gemini_api_key {
      max-width: 500px;
      margin: 8px auto;
      padding: 14px 16px;
      border: 1px solid #1e293b;
      border-radius: 10px;
      font-size: 13px;
      background: #0f172a;
      color: #e2e8f0;
    }
    .gemini_api_key label {
      display: block;
      font-weight: bold;
      text-align: center;
      color: #f8fafc;
    }
    .gemini_api_key p {
      text-align: center;
      margin: 6px 0;
    }
    .gemini_api_key input {
      width: 100%;
      font-size: 13px;
      padding: 7px 10px;
      margin-top: 4px;
      border: 1px solid #334155;
      border-radius: 7px;
      background: #020617;
      color: #f1f5f9;
    }
    .gemini_api_key input:focus {
      outline: none;
      border-color: #22d3ee;
    }
    .api_key_help {
      font-size: 12px;
      color: #94a3b8;
    }
    .api_key_help a { color: #22d3ee; }
    .pass_hint {
      margin: 8px 0 0;
      font-size: 12px;
      color: #fbbf24;
    }
    .auth_error {
      color: #f43f5e;
    }
    .journals {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
      max-width: 640px;
      margin: 0 auto;
      padding: 6px 0 20px;
    }
    .journal_card {
      display: flex;
      flex-direction: column;
      padding: 0;
      border: 1px solid #1e293b;
      border-radius: 10px;
      overflow: hidden;
      background: #0f172a;
      text-align: center;
      color: #f1f5f9;
      transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease;
    }
    .journal_card:hover,
    .journal_card:focus-visible {
      cursor: pointer;
      background: #131f38;
      border-color: #22d3ee;
      transform: translateY(-2px);
      outline: none;
    }
    .journal_cover {
      width: 100%;
      height: 112px;
      overflow: hidden;
      background: #020617;
      border-bottom: 1px solid #1e293b;
    }
    .journal_cover img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .journal_body {
      padding: 10px 12px 12px;
      flex: 1;
    }
    .journal_body h2 {
      font-size: 15px;
      margin: 0 0 5px;
      color: #f8fafc;
    }
    .journal_body p {
      font-size: 12px;
      color: #94a3b8;
      margin: 0;
      font-style: italic;
      line-height: 1.4;
    }
    .site_footer {
      border-top: 1px solid #1e293b;
      padding: 12px 4px;
      text-align: center;
      font-size: 11px;
      color: #64748b;
    }
    @media (max-width: 600px) {
      .journals { grid-template-columns: 1fr; }
    }
  `
})
export class AppComponent {
  private readonly journalEntries = inject(JournalEntries);

  readonly journals = this.journalEntries.getJournals();
  api_key = '';
  selected_journal = signal('');
  pass_hint = signal(false);
  auth_error = signal('');
  logging_in = signal(false);

  goHome(event: Event) {
    event.preventDefault();
    this.selected_journal.set('');
  }

  goBack() {
    return () => {
      this.selected_journal.set('');
    };
  }

  logoutFn() {
    return () => {
      void this.logout();
    };
  }

  async logout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // сессия всё равно сбрасывается на клиенте
    }
    this.api_key = '';
    this.selected_journal.set('');
  }

  async select_journal(journalId: JournalVolume['id']) {
    if (this.api_key.trim() === '' || this.logging_in()) {
      this.pass_hint.set(this.api_key.trim() === '');
      return;
    }
    this.logging_in.set(true);
    this.auth_error.set('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: this.api_key.trim() }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        this.auth_error.set(data.error || 'Sign-in failed. Check your personal pass.');
        return;
      }
      this.pass_hint.set(false);
      this.selected_journal.set(journalId);
    } catch {
      this.auth_error.set('Could not reach the server. Make sure the Worker is running (npm run worker:dev).');
    } finally {
      this.logging_in.set(false);
    }
  }
}
