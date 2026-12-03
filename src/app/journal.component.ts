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

import { Component, inject, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { EntryComponent } from './entry.component';
import { JournalEntries, JournalEntry, PinnedQA } from './journal-entries';
import { FormsModule } from '@angular/forms';
import { JOURNAL_MODELS, PROVIDER_LABELS, PROVIDER_ORDER, findJournalModel, type JournalModel, type ProviderId } from '../shared/models';
import { ColorfulTextComponent } from './colorful-text.component';
import { MarkdownPipe } from './markdown.pipe';

interface ChatRecord {
    question: string;
    answer: string;
    model: string;
    time: string;
}

@Component({
  selector: 'app-journal',
  standalone: true,
  imports: [EntryComponent, FormsModule, ColorfulTextComponent, MarkdownPipe],
  template: `

    <div class="header_nav">
        <div class="back_button" (click)="goBack()">
         ← Switch Journals
        </div>
        <div class="back_button logout_button" (click)="logout()">
         ⏻ Sign out
        </div>
    </div>

    <div class="question_box">
        <div class="error_message" [hidden]="error_message.length == 0">
            {{error_message}}
        </div>
        <label for="question">Share a thought or question about your journal</label>
        <textarea id="question" name="question" rows="6" maxlength="4000" [(ngModel)]="question" (keydown)="inputChanged($event)" placeholder="Write your thoughts or ask a question (Ctrl+Enter to submit)..."></textarea>
        <div class="question_actions">
            <span class="char_count">{{question.length}} / 4000</span>
            <div class="action_controls">
                <select class="model_select" name="model" [(ngModel)]="selected_model" aria-label="AI model">
                    @for (provider of providerOrder; track provider) {
                        <optgroup [label]="providerLabels[provider]">
                            @for (model of modelsByProvider(provider); track model.key) {
                                <option [value]="model.key">{{ model.label }}</option>
                            }
                        </optgroup>
                    }
                </select>
                @if (selectedProvider === 'google') {
                    <label class="web_toggle" title="Enable Google Search grounding">
                        <input type="checkbox" name="web_search" [(ngModel)]="useWeb" /> web
                    </label>
                }
                <button (click)="ask_question()" [disabled]="loading">Ask</button>
            </div>
        </div>
        <div class="helper_heading">Feeling stuck?</div>
        <div class="helper_text">Try asking one of these questions:</div>
        <ol class="helper_list">
            <li (click)="ask('What is the core insight across these entries?')">What is the core insight across these entries?</li>
            <li (click)="ask('What principles and goals emerge from this chronicle?')">What principles and goals emerge from this chronicle?</li>
            <li (click)="ask('Can you summarize the overall tone and direction of this journal?')">Can you summarize the overall tone and direction of this journal?</li>
            <li (click)="ask('Сделай краткий обзор моих успехов за последнюю неделю')">Обзор успехов за неделю</li>
            <li (click)="ask('Какие технические сложности у меня возникали чаще всего?')">Анализ сложностей</li>
            <li (click)="ask('На основе моих записей, какой следующий шаг в обучении мне стоит сделать?')">Совет по обучению</li>
        </ol>
    </div>

    <div class="loading" [hidden]="!loading">
        Asking your question...
    </div>

    <div class="answer_box" [hidden]="answer.length == 0">
        <h1 [hidden]="!valid_answer"><app-colorful-text text="Reflection:" /> <button type="button" class="pin_inline" title="Pin this answer" (click)="pinCurrentAnswer()">📌</button></h1>
        @for(answerLine of answer.split("\n");track answerLine) {
            <div>{{answerLine}}</div>
        }
    </div>

    @if (pins.length > 0) {
        <div class="pinned_box">
            <div class="history_heading">📌 Pinned</div>
            @for (pin of pins; track pin.id) {
                <div class="history_item">
                    <div class="history_question">{{ pin.question }}</div>
                    <div class="history_meta">{{ pin.model }} · {{ formatPinDate(pin) }} <button type="button" class="unpin_btn" title="Unpin" (click)="unpin(pin)">Unpin</button></div>
                    <div class="history_answer markdown_body" [innerHTML]="pin.answer | markdown"></div>
                </div>
            }
        </div>
    }

    <h1 class="journal_entries_header"><app-colorful-text [text]="entriesHeaderText" /></h1>
    @if (journalEntries.loading()) {
        <div class="entries_loading">Loading entries…</div>
    }

    <div class="composer">
        <div class="composer_header">{{ editingId ? 'Edit entry' : 'New entry' }}</div>
        <div class="composer_row">
            <label class="composer_label" for="entry_date">Date</label>
            <input id="entry_date" class="composer_date" type="date" name="entry_date" [(ngModel)]="draftDate" />
        </div>
        <textarea id="entry_text" name="entry_text" rows="8" maxlength="20000" [(ngModel)]="draftText" placeholder="Write your entry in Markdown..."></textarea>
        <div class="composer_actions">
            <button type="button" class="save_btn" (click)="saveEntry()" [disabled]="!draftText.trim()">Save</button>
            @if (editingId) {
                <button type="button" class="cancel_btn" (click)="cancelEdit()">Cancel</button>
            }
        </div>
        <div class="preview_heading">Preview</div>
        <div class="preview markdown_body" [innerHTML]="draftText | markdown"></div>
    </div>

    @for(entry of journalEntries.getEntries(this.selected_journal);track $index) {
        <div class="entry_wrap" [class.entry_wrap_pinned]="entry.pinned">
            <app-entry [entry]="entry" />
            @if (entry.id) {
                <div class="entry_actions">
                    <button type="button" class="entry_action" [class.entry_action_pinned]="entry.pinned" [title]="entry.pinned ? 'Unpin entry' : 'Pin entry'" (click)="togglePin(entry)">📌</button>
                    <button type="button" class="entry_action" title="Edit" (click)="startEdit(entry)">✎</button>
                    <button type="button" class="entry_action entry_action_delete" title="Delete" (click)="deleteEntry(entry)">✕</button>
                </div>
            }
        </div>
    }

    @if (history.length > 0) {
        <div class="history_box">
            <div class="history_heading">Session Q&amp;A</div>
            @for (record of history; track $index) {
                <div class="history_item">
                    <div class="history_question">{{ record.question }}</div>
                    <div class="history_meta">{{ record.model }} · {{ record.time }} <button type="button" class="pin_inline" [class.pin_inline_active]="isRecordPinned(record)" [title]="isRecordPinned(record) ? 'Unpin this Q&A' : 'Pin this Q&A'" (click)="toggleHistoryPin(record)">📌</button></div>
                    <div class="history_answer markdown_body" [innerHTML]="record.answer | markdown"></div>
                </div>
            }
        </div>
    }


`,
  styles: `
    :host {
      display: block;
      color: #f1f5f9;
    }
    .back_button {
        font-size: 12px;
        margin: 10px 0 0 20px;
        font-weight: bold;
        padding: 6px 12px;
        background-color: #0f172a;
        color: #cbd5e1;
        border: 1px solid #1e293b;
        border-radius: 20px;
        display: inline-block;
        transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
    }
    .back_button:hover {
        cursor: pointer;
        background-color: #1e293b;
        color: #22d3ee;
        border-color: #0891b2;
    }
    h1.journal_entries_header {
        margin: 24px 20px 8px;
        font-size: 20px;
        text-align: center;
        color: #f8fafc;
    }
    .question_box {
        padding: 20px;
        border: 1px solid #1e293b;
        border-radius: 12px;
        margin: 20px;
        background: #0f172a;
        color: #e2e8f0;
    }
    .question_box label {
        display: block;
        font-weight: bold;
        margin-bottom: 8px;
        text-align: center;
        color: #f8fafc;
    }
    .question_box textarea {
        width: 100%;
        font-size: 15px;
        line-height: 1.5;
        padding: 10px 12px;
        margin: 8px 0;
        border: 1px solid #334155;
        border-radius: 8px;
        resize: vertical;
        font-family: inherit;
        background: #020617;
        color: #f1f5f9;
    }
    .question_box textarea:focus {
        outline: none;
        border-color: #22d3ee;
    }
    .question_actions {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
    }
    .action_controls {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    .model_select {
        background: #020617;
        color: #cbd5e1;
        border: 1px solid #334155;
        border-radius: 6px;
        padding: 6px 8px;
        font-size: 12px;
    }
    .char_count {
        font-size: 12px;
        color: #94a3b8;
    }
    .question_box button {
        background: linear-gradient(90deg, #0891b2, #4f46e5);
        border: 0;
        border-radius: 6px;
        padding: 7px 16px;
        color: #fff;
        font-weight: bold;
    }
    .question_box button:hover {
        filter: brightness(1.12);
        cursor: pointer;
    }
    .question_box button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }
    .error_message {
        padding: 10px;
        margin-bottom: 10px;
        background: rgba(127, 29, 29, 0.55);
        border: 1px solid #f43f5e;
        border-radius: 6px;
        font-size: 14px;
        color: #fecdd3;
    }
    .answer_box {
        padding: 16px 20px;
        margin: 20px;
        border: 1px solid #1e293b;
        border-radius: 12px;
        background: #0f172a;
        color: #e2e8f0;
        line-height: 1.6;
    }
    .answer_box h1 {
        font-weight: bold;
        margin-bottom: 8px;
        font-size: 16px;
        text-align: center;
        color: #22d3ee;
    }
    .answer_box p {
        margin-bottom: 1px;
    }
    .loading {
        text-align: center;
        padding: 12px;
        margin: 20px;
        border: 1px solid #1e293b;
        border-radius: 12px;
        background: #0f172a;
        color: #22d3ee;
        font-weight: bold;
        font-size: 16px;
    }
    .helper_heading {
        margin-top: 20px;
        font-size: 16px;
        font-weight: bold;
        color: #cbd5e1;
        text-align: center;
    }
    .helper_text {
        font-size: 14px;
        color: #94a3b8;
        text-align: center;
    }
    .helper_list {
        font-size: 14px;
    }
    .helper_list li {
        margin-bottom: 5px;
        color: #94a3b8;
        text-decoration: underline;
    }
    .helper_list li:hover {
        cursor: pointer;
        color: #22d3ee;
        text-decoration: underline;
    }
`
})
export class JournalComponent implements OnInit, OnChanges {

    @Input() selected_journal = ""
    @Input() goBack = () => {

    }
    @Input() logout = () => {

    }
    
    journalEntries = inject(JournalEntries)

    question = ""
    answer = ""
    valid_answer = false
    error_message = ""
    loading = false
    selected_model = "gemini-2.5-flash"
    useWeb = false
    readonly providerOrder = PROVIDER_ORDER
    readonly providerLabels = PROVIDER_LABELS
    readonly allModels = JOURNAL_MODELS

    modelsByProvider(provider: ProviderId): JournalModel[] {
        return this.allModels.filter((model) => model.provider === provider);
    }

    get selectedProvider(): ProviderId | '' {
        return findJournalModel(this.selected_model)?.provider ?? '';
    }

    get entriesHeaderText(): string {
        return `${this.journalEntries.getJournalMeta(this.selected_journal)?.title || 'Journal'} — Entries`;
    }

    draftDate = this.formatLocalDate();
    draftText = '';
    editingId = '';
    history: ChatRecord[] = [];
    pins: PinnedQA[] = [];

    ngOnInit() {
        this.loadSessionHistory();
        void this.journalEntries.loadEntries(this.selected_journal);
        void this.refreshPins();
    }

    ngOnChanges(changes: SimpleChanges) {
        if (changes['selected_journal'] && !changes['selected_journal'].firstChange) {
            this.cancelEdit();
            this.loadSessionHistory();
            void this.journalEntries.loadEntries(this.selected_journal);
            void this.refreshPins();
        }
    }

    private async refreshPins() {
        await this.journalEntries.loadPins(this.selected_journal);
        this.pins = this.journalEntries.getPins(this.selected_journal);
    }

    formatPinDate(pin: PinnedQA): string {
        return new Date(pin.createdAt).toLocaleString();
    }

    async togglePin(entry: JournalEntry) {
        if (!entry.id) {
            return;
        }
        try {
            await this.journalEntries.toggleEntryPin(this.selected_journal, entry.id, !entry.pinned);
        } catch {
            this.error_message = 'Failed to pin entry. Try again.';
        }
    }

    async pinHistoryRecord(record: ChatRecord) {
        try {
            await this.journalEntries.pinAnswer(this.selected_journal, {
                question: record.question,
                answer: record.answer,
                model: record.model,
            });
            await this.refreshPins();
        } catch {
            this.error_message = 'Failed to pin answer. Try again.';
        }
    }

    async pinCurrentAnswer() {
        if (!this.answer) {
            return;
        }
        const record: ChatRecord = {
            question: this.question,
            answer: this.answer,
            model: this.selected_model,
            time: '',
        };
        await this.toggleHistoryPin(record);
    }

    isRecordPinned(record: ChatRecord): boolean {
        return this.pins.some((p) => p.question === record.question && p.answer === record.answer);
    }

    async toggleHistoryPin(record: ChatRecord) {
        const existing = this.pins.find((p) => p.question === record.question && p.answer === record.answer);
        if (existing) {
            await this.unpin(existing);
            return;
        }
        await this.pinHistoryRecord(record);
    }

    async unpin(pin: PinnedQA) {
        try {
            await this.journalEntries.unpinAnswer(this.selected_journal, pin.id);
            this.pins = this.pins.filter((p) => p.id !== pin.id);
        } catch {
            this.error_message = 'Failed to unpin. Try again.';
        }
    }

    private historyKey(): string {
        return `journal_chat_${this.selected_journal}`;
    }

    private loadSessionHistory() {
        try {
            this.history = JSON.parse(sessionStorage.getItem(this.historyKey()) ?? '[]');
        } catch {
            this.history = [];
        }
    }

    private persistSessionHistory() {
        try {
            sessionStorage.setItem(this.historyKey(), JSON.stringify(this.history));
        } catch {
            // sessionStorage may be unavailable; history stays in memory only
        }
    }

    private recordHistory(question: string, answer: string, model: string) {
        this.history.unshift({
            question,
            answer,
            model,
            time: new Date().toLocaleTimeString(),
        });
        this.persistSessionHistory();
    }

    private formatLocalDate(date = new Date()): string {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    startEdit(entry: JournalEntry) {
        if (!entry.id) {
            return;
        }
        this.editingId = entry.id;
        this.draftDate = entry.date;
        this.draftText = entry.entry;
    }

    cancelEdit() {
        this.editingId = '';
        this.draftDate = this.formatLocalDate();
        this.draftText = '';
    }

    async saveEntry() {
        const text = this.draftText.trim();
        if (!text) {
            this.error_message = 'Entry text cannot be empty.';
            return;
        }
        const entry = { date: this.draftDate || this.formatLocalDate(), entry: text };
        try {
            if (this.editingId) {
                await this.journalEntries.updateEntry(this.selected_journal, this.editingId, entry);
            } else {
                await this.journalEntries.addEntry(this.selected_journal, entry);
            }
        } catch {
            this.error_message = 'Failed to save entry. Check your connection and try again.';
            return;
        }
        this.error_message = '';
        this.cancelEdit();
    }

    async deleteEntry(entry: JournalEntry) {
        if (!entry.id || !confirm(`Delete entry from ${entry.date}?`)) {
            return;
        }
        try {
            await this.journalEntries.deleteEntry(this.selected_journal, entry.id);
        } catch {
            this.error_message = 'Failed to delete entry. Check your connection and try again.';
            return;
        }
        if (this.editingId === entry.id) {
            this.cancelEdit();
        }
    }

    inputChanged(e: KeyboardEvent) {
        if(e.key == "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            this.ask_question()
        }
        if(this.question != "") {
            this.error_message = ""
        }
    }

    async ask_question() {
        if(this.question == "") {
            this.error_message = "Please enter a question about your journal."
            return
        }
        await this.ask(this.question)
    }

    async ask(question_to_ask: string) {
        this.question = question_to_ask
        this.error_message = ""

        this.loading = true

        const today = new Date();
        const formattedDate = today.toLocaleDateString('en-US');
        
        let prompt = `This is today's date: ${formattedDate}. I'm passing you a list of journal entries at the end of this prompt. Here is a question the author just asked about all of the entries: ${question_to_ask}. Please pay attention to dates. The author might have said something like 'what did I do last month?'. Please use the current date I provided, and use the dates on each entry to look at the correct ones. Please answer the author's question. Be brief. If they ask about 1 entry, 2-3 sentences is ok. If they ask about 2-3 entries, 1 sentence each, or a 3-5 sentence summary is ok. If they ask about more entries, just do 1-2 sentences each, like a bulleted list. Please try your best to answer the author's question. Here are the entries:\n`;

        for(let entry of this.journalEntries.getEntries(this.selected_journal)) {
            prompt += `${entry.date}\n${entry.entry}\n\n`
        }
        const result = await this.callModel(prompt)

        this.loading = false

        if (result.ok) {
            this.answer = result.text
            this.valid_answer = true
            this.recordHistory(question_to_ask, result.text, this.selected_model)
        } else {
            this.error_message = result.error
            this.answer = ""
            this.valid_answer = false
        }
    }

    async callModel(prompt: string): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
        try {
            const response = await fetch('/api/ai/ask', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    prompt,
                    model: this.selected_model,
                    grounding: this.useWeb,
                }),
            });
            const data = (await response.json()) as { text?: string; error?: string };
            if (!response.ok) {
                return { ok: false, error: data.error || `Request failed (HTTP ${response.status})` };
            }
            const text = data.text?.trim() ?? '';
            if (!text) {
                return { ok: false, error: 'Model returned an empty response. Please try again.' };
            }
            return { ok: true, text };
        } catch (e: unknown) {
            console.error('AI API error:', e);
            return { ok: false, error: 'Could not reach the AI service. Make sure the Worker is running (npm run worker:dev).' };
        }
    }


}
