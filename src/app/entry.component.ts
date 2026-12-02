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

import { Component, input } from '@angular/core';
import { MarkdownPipe } from './markdown.pipe';

interface Entry {
    date: string;
    entry: string;
}

@Component({
  selector: 'app-entry',
  standalone: true,
  imports: [MarkdownPipe],
  template: `
        <div class="entry">
            <div class="date">{{entry().date}}</div>
            <div class="text" [innerHTML]="entry().entry | markdown"></div>
        </div>
`,
  styles: `
    :host {
        display: block;
    }
    .date {
        font-size: 10px;
        font-weight: bold;
        color: #22d3ee;
        margin-bottom: 5px;
    }
    .entry {
        padding: 20px 30px;
        font-family: sans-serif;
        border-bottom: 1px solid #1e293b;
    }
    .text {
        line-height: 1.65;
        color: #cbd5e1;
    }
    .text ::ng-deep p {
        margin: 0 0 0.6em;
    }
    .text ::ng-deep p:last-child {
        margin-bottom: 0;
    }
    .text ::ng-deep ul,
    .text ::ng-deep ol {
        margin: 0.4em 0 0.8em;
        padding-left: 1.4em;
    }
    .text ::ng-deep li {
        margin-bottom: 0.2em;
    }
    .text ::ng-deep code {
        background: #020617;
        border: 1px solid #1e293b;
        border-radius: 4px;
        padding: 1px 5px;
        font-size: 0.9em;
        color: #22d3ee;
    }
    .text ::ng-deep pre {
        background: #020617;
        border: 1px solid #1e293b;
        border-radius: 8px;
        padding: 10px 12px;
        overflow-x: auto;
        margin: 0.6em 0;
    }
    .text ::ng-deep pre code {
        background: none;
        border: 0;
        padding: 0;
        color: #cbd5e1;
    }
    .text ::ng-deep blockquote {
        border-left: 3px solid #22d3ee;
        margin: 0.6em 0;
        padding: 2px 12px;
        color: #94a3b8;
        font-style: italic;
    }
    .text ::ng-deep a {
        color: #22d3ee;
    }
    .text ::ng-deep h1,
    .text ::ng-deep h2,
    .text ::ng-deep h3,
    .text ::ng-deep h4 {
        color: #f8fafc;
        margin: 0.8em 0 0.4em;
        line-height: 1.3;
    }
    .text ::ng-deep table {
        border-collapse: collapse;
        margin: 0.6em 0;
    }
    .text ::ng-deep th,
    .text ::ng-deep td {
        border: 1px solid #1e293b;
        padding: 4px 10px;
    }
    .text ::ng-deep th {
        background: #0f172a;
        color: #f8fafc;
    }
`
})
export class EntryComponent {
    entry = input.required<Entry>()
}
