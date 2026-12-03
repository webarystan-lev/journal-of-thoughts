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

import { Injectable, signal } from '@angular/core';
import { ConvexHttpClient } from 'convex/browser';
import { anyApi } from 'convex/server';
import { environment } from '../environments/environment';

export interface JournalEntry {
  id?: string;
  date: string;
  entry: string;
  pinned?: boolean;
}

export interface PinnedQA {
  id: string;
  question: string;
  answer: string;
  model: string;
  createdAt: number;
}

export interface JournalVolume {
  id: 'short' | 'long' | 'ai' | 'school-of-christ';
  title: string;
  subtitle: string;
  image: string;
  imageAlt: string;
}

@Injectable({ providedIn: 'root' })
export class JournalEntries {
  private readonly volumes: JournalVolume[] = [
    {
      id: 'short',
      title: 'Shekhinah Mission',
      subtitle:
        '“Where quiet presence dwells within the architecture of thought, every word becomes a vessel of light.”',
      image: 'assets/journals/shekhinah-mission.jpg',
      imageAlt: 'Warm golden light streaming onto an open journal in a quiet sanctuary',
    },
    {
      id: 'long',
      title: 'Web Development',
      subtitle: '“Simplicity is prerequisite for reliability.” — Edsger W. Dijkstra',
      image: 'assets/journals/web-development.jpg',
      imageAlt: 'Minimalist developer studio desk with geometric wireframes and warm lamp light',
    },
    {
      id: 'ai',
      title: 'Artificial Intelligence',
      subtitle:
        '“Reasoning is a clear lens: when shaped with discipline, silicon intelligence illuminates human craft.”',
      image: 'assets/journals/artificial-intelligence.jpg',
      imageAlt: 'Luminous crystalline prism and neural constellation in deep indigo light',
    },
    {
      id: 'school-of-christ',
      title: 'School of Christ Kazakhstan',
      subtitle:
        '“Across the vast Kazakh steppe, sound teaching and steady prayer raise faithful shepherds for every city.”',
      image: 'assets/journals/school-of-christ-kazakhstan.jpg',
      imageAlt: 'Golden sunrise over the Kazakh steppe and mountains seen beside an open book and lantern',
    },
  ];

  getJournals(): JournalVolume[] {
    return this.volumes;
  }

  getJournalMeta(selected_journal: string): JournalVolume | undefined {
    return this.volumes.find((v) => v.id === selected_journal);
  }

  private readonly client = new ConvexHttpClient(environment.convexUrl);
  private readonly cache = new Map<string, JournalEntry[]>();
  private readonly pinsCache = new Map<string, PinnedQA[]>();
  readonly loading = signal(false);

  async loadEntries(selected_journal: string): Promise<void> {
    if (this.cache.has(selected_journal)) {
      return;
    }
    this.loading.set(true);
    try {
      const docs = await this.client.query(anyApi['entries']['list'], { journalId: selected_journal });
      this.cache.set(
        selected_journal,
        (docs as { _id: string; date: string; body: string; pinned?: boolean }[]).map((doc) => ({
          id: doc._id,
          date: doc.date,
          entry: doc.body,
          pinned: doc.pinned === true,
        }))
      );
    } catch (error) {
      console.error('Failed to load entries from Convex:', error);
    } finally {
      this.loading.set(false);
    }
  }

  getEntries(selected_journal: string): JournalEntry[] {
    return this.cache.get(selected_journal) ?? this.getSeedEntries(selected_journal);
  }

  async addEntry(selected_journal: string, entry: JournalEntry): Promise<void> {
    const id = await this.client.mutation(anyApi['entries']['add'], {
      journalId: selected_journal,
      date: entry.date,
      body: entry.entry,
    });
    this.cache.get(selected_journal)?.unshift({ ...entry, id: String(id) });
  }

  async updateEntry(selected_journal: string, id: string, entry: JournalEntry): Promise<void> {
    await this.client.mutation(anyApi['entries']['update'], {
      id,
      date: entry.date,
      body: entry.entry,
    });
    const entries = this.cache.get(selected_journal);
    const index = entries?.findIndex((item) => item.id === id) ?? -1;
    if (entries && index >= 0) {
      entries[index] = { ...entries[index], ...entry, id };
    }
  }

  async toggleEntryPin(selected_journal: string, id: string, pinned: boolean): Promise<void> {
    await this.client.mutation(anyApi['entries']['update'], { id, pinned });
    const entries = this.cache.get(selected_journal);
    const index = entries?.findIndex((item) => item.id === id) ?? -1;
    if (entries && index >= 0) {
      entries[index] = { ...entries[index], pinned };
    }
  }

  async loadPins(selected_journal: string): Promise<void> {
    if (this.pinsCache.has(selected_journal)) {
      return;
    }
    try {
      const docs = await this.client.query(anyApi['pins']['list'], { journalId: selected_journal });
      this.pinsCache.set(
        selected_journal,
        (docs as { _id: string; question: string; answer: string; model: string; createdAt: number }[]).map(
          (doc) => ({
            id: doc._id,
            question: doc.question,
            answer: doc.answer,
            model: doc.model,
            createdAt: doc.createdAt,
          })
        )
      );
    } catch (error) {
      console.error('Failed to load pins from Convex:', error);
    }
  }

  getPins(selected_journal: string): PinnedQA[] {
    return this.pinsCache.get(selected_journal) ?? [];
  }

  async pinAnswer(
    selected_journal: string,
    qa: { question: string; answer: string; model: string }
  ): Promise<void> {
    const id = await this.client.mutation(anyApi['pins']['add'], {
      journalId: selected_journal,
      question: qa.question,
      answer: qa.answer,
      model: qa.model,
    });
    const pins = this.pinsCache.get(selected_journal) ?? [];
    if (!pins.some((p) => p.question === qa.question && p.answer === qa.answer)) {
      pins.unshift({ id: String(id), ...qa, createdAt: Date.now() });
      this.pinsCache.set(selected_journal, pins);
    }
  }

  async unpinAnswer(selected_journal: string, id: string): Promise<void> {
    await this.client.mutation(anyApi['pins']['remove'], { id });
    const pins = this.pinsCache.get(selected_journal);
    const index = pins?.findIndex((p) => p.id === id) ?? -1;
    if (pins && index >= 0) {
      pins.splice(index, 1);
    }
  }

  async deleteEntry(selected_journal: string, id: string): Promise<void> {
    await this.client.mutation(anyApi['entries']['remove'], { id });
    const entries = this.cache.get(selected_journal);
    const index = entries?.findIndex((item) => item.id === id) ?? -1;
    if (entries && index >= 0) {
      entries.splice(index, 1);
    }
  }

  private getSeedEntries(selected_journal: string): JournalEntry[] {
    switch (selected_journal) {
      case 'short':
        return this.short_entries;
      case 'long':
        return this.long_entries;
      case 'ai':
        return this.ai_entries;
      case 'school-of-christ':
        return this.school_of_christ_entries;
      default:
        return this.blank_entries;
    }
  }

  private blank_entries: JournalEntry[] = [
    {
      date: ' ',
      entry: ' ',
    },
  ];

    // Shekhinah Mission chronicle (~1000 chars per article)
    private short_entries = [
        {
            "date": "2026-11-10",
            "entry": "Today I paused before opening a single editor window and reflected on what the Shekhinah Mission truly asks of us. It is easy to mistake constant motion for spiritual or creative progress, yet noise rarely builds anything enduring. When we treat digital architecture as a quiet sanctuary rather than a marketplace of distractions, every choice becomes intentional. I noticed how much clarity returned the moment I removed cluttered tools and returned to fundamentals: clean structure, honest words, and patient attention. True presence does not compete with technology; rather, it illuminates how technology ought to serve human dignity, memory, and conscience. Even the smallest interface can carry warmth when crafted without haste or vanity. My goal for this cycle is to guard the morning stillness first, write only what carries truth, and let every technical decision reflect order, humility, and steady service to those who seek light in an overwhelming age.",
        },
        {
            "date": "2026-11-13",
            "entry": "An insight arrived while studying how ancient traditions speak of dwelling light and how modern systems preserve living memory. In the Shekhinah Mission, remembrance is not passive nostalgia—it is active stewardship of meaning across time. When someone records a sincere reflection, a doubt, or a moment of gratitude, that fragment becomes a lantern for a future day when clarity feels distant. Tonight I mapped out how a personal chronicle should feel: unhurried, uncluttered, and free of manipulative alerts or artificial urgency. Every surface should invite candor rather than performance. Even a small detail—centering the page, softening harsh labels, removing noisy technical jargon—changes the inner posture of the reader and turns a screen into a quiet desk. Craftsmanship in service of the spirit means refining the invisible joints until the space itself breathes peace and encourages honest self-examination.",
        },
        {
            "date": "2026-11-16",
            "entry": "Gratitude and discipline walked side by side today. There were moments of fatigue when old habits urged me to rush through tasks just to mark them finished, yet slowing down revealed subtle flaws I would otherwise have overlooked. Patience is not delay; it is respect for the work's true form. In the context of the Shekhinah Mission, every small act of faithfulness—keeping a promise, clarifying a messy note, helping a companion see their own strength—carries far more weight than grand declarations. I spent an hour reviewing earlier entries and saw a clear thread emerging: whenever anxiety grew loud, it stemmed from trying to control distant outcomes instead of tending the task right before my hands. Returning to quiet stewardship restored steadiness, reminding me that light spreads naturally when the vessel is kept clean, open, and unhurried throughout every season of labor.",
        },
        {
            "date": "2026-11-19",
            "entry": "A conversation about community and responsibility left a deep mark on my evening thoughts. Building solitary tools is straightforward, but cultivating a shared mission requires listening beyond one's own preferences. Each person carries a distinct cadence, unspoken burdens, and a unique spark of insight. If the Shekhinah Mission is to become a genuine bridge between contemplation and daily life, it must honor both solitude and fellowship. Solitude teaches us to hear truth without applause; fellowship tests whether our ideals hold up in kindness, patience, and practical care. I wrote down three principles to carry forward: never trade integrity for speed, always leave a system simpler and warmer than we found it, and remember that behind every screen sits a living soul searching for coherence, encouragement, and quiet hope amidst the noise of modern life.",
        },
        {
            "date": "2026-11-22",
            "entry": "Silence proved to be the finest teacher this weekend. Stepping away from constant feeds gave my mind room to untangle complex questions that hours of forced analysis could not resolve. It is remarkable how quickly clarity returns once we stop feeding every passing impulse. Within the Shekhinah Mission, digital tools should act like a clear window rather than a hall of mirrors—reflecting reality faithfully without magnifying vanity or fear. I revisited the mission notes and refined our core direction: keep personal chronicles private and sacred, design interfaces that calm rather than agitate, and use intelligence as a gentle lantern for pattern recognition rather than a substitute for human conscience. When purpose leads and tools follow humbly, work ceases to feel fragmented and becomes an offering of steady, joyful, and deeply grounded craftsmanship.",
        },
        {
            "date": "2026-11-26",
            "entry": "As this chapter of reflection closes, I feel a quiet confidence replacing earlier uncertainty. Progress along the Shekhinah Mission is rarely measured by dramatic leaps; it appears in steadier attention, cleaner habits, and a deeper willingness to align daily labor with enduring values. Reviewing the past two weeks reveals how much growth happens beneath the surface when we consistently show up with sincerity. Every note written in honesty, every structure simplified, and every distraction gently set aside prepares fertile ground for what comes next. Tomorrow brings fresh technical and creative work, yet the anchor remains unchanged: cultivate inner stillness, honor truth in small details, carry compassion into every exchange, and build digital spaces where wisdom and technology dwell together in peace, clarity, and purposeful service.",
        }
    ].reverse()

    // Web Development chronicle (~1000 chars per article)
    private long_entries = [
        {
            "date": "2026-11-08",
            "entry": "Started the morning by auditing the entire dependency tree and build pipeline from first principles. Legacy tooling often hides beneath layers of transitive packages until a routine upgrade exposes version mismatches, peer conflicts, and deprecated builders. Clearing out the stale lockfile, pruning obsolete test runners that were no longer wired into the project, and aligning Angular 22 with TypeScript 6.0 immediately cut hundreds of unnecessary packages down to a lean, vulnerability-free baseline. The lesson applies far beyond JavaScript: complexity accumulates silently whenever we patch around symptoms instead of inspecting the foundation. Taking an hour to read the actual lockfile and peer dependency rules saved days of guesswork. Once the root cause was addressed cleanly, both local builds and strict type checks became fast, predictable, and transparent—giving the whole application a dependable floor to stand on.",
        },
        {
            "date": "2026-11-12",
            "entry": "Migrating from legacy Webpack builders to Angular's modern application builder reminded me how much speed and clarity come from embracing current platform standards. By switching the workspace targets to `@angular/build` and updating module resolution to `bundler`, deprecation warnings vanished and incremental rebuilds felt noticeably snappier. Removing unused build plugins also dropped more than four hundred legacy packages from `node_modules` in a single sweep. Good frontend architecture is mostly about removing friction between an idea and its verification in the browser. When configuration files are concise, type definitions are strict, and unused abstractions are stripped away, every change becomes easy to reason about. I also spent time verifying bundle budgets and noticing which libraries belonged on the server versus the client—an essential habit before scaling any single-page application toward real production traffic.",
        },
        {
            "date": "2026-11-15",
            "entry": "Focused today on preparing the deployment workflow for Cloudflare Pages. Differences between a local developer workstation and a cloud CI build container can easily trip up an otherwise healthy codebase—especially when local Node versions race ahead of LTS environments. Adding an explicit `.nvmrc` alongside strict `engines` fields in `package.json` ensures that both local tooling and Cloudflare's build image agree on a stable Node 24 LTS runtime while remaining compatible with newer local installations. Beyond version pinning, static SPA hosting demands careful attention to output directories, caching headers, and fallback routing so deep links resolve smoothly without 404 surprises. Treating deployment parity as a first-class engineering feature early on eliminates entire categories of environment-only bugs and keeps every release calm, repeatable, and easy to audit.",
        },
        {
            "date": "2026-11-18",
            "entry": "Worked through the SDK migration in the service and component layers today, replacing deprecated client wrappers with the modern `@google/genai` Interactions API. Inspecting the actual `.d.ts` type declarations shipped in `node_modules` proved infinitely more reliable than relying on old blog snippets or memory. Strict TypeScript checks caught every mismatch right at compile time, and handling unknown error types cleanly removed brittle `any` casts from the async request path. Just as importantly, stripping stale vendor branding and placeholder labels out of the UI gave the workspace an authentic voice of its own. Keeping external API interactions isolated behind a clean method boundary also prepares the codebase for future server-side execution via edge functions or backend actions—ensuring credentials never need to live in client bundles once the prototype grows into a production platform.",
        },
        {
            "date": "2026-11-21",
            "entry": "Spent the afternoon refining layout geometry, typography, and visual balance across the standalone Angular components. It is surprising how often small CSS oversights—missing `box-sizing: border-box`, inline custom component hosts lacking `display: block`, or uncentered headings inside wide containers—make an otherwise solid interface feel unfinished. Adding clean `:host` rules, centering headings consistently across every view, and replacing cramped single-line inputs with comfortable multi-line textareas transformed how the workspace feels to read and write in. Giving prose generous line height and breathing room makes longer reflections genuinely pleasant to revisit on both desktop and mobile screens. Great web interfaces rarely rely on flashy effects; they earn trust through proportion, clarity, and predictable keyboard interactions that never fight the user's natural flow.",
        },
        {
            "date": "2026-11-25",
            "entry": "Reviewed the overall repository hygiene and maintainability checklist before wrapping up this sprint. Clean Git status, accurate `.gitignore` rules for generated build artifacts, synchronized scripts, and verified production builds form the backbone of calm engineering. When every configuration file tells the truth about how the project is built, served, and deployed, onboarding or returning after a break takes minutes instead of hours. Looking ahead, the next milestones are clear: introduce real persistent storage for user-authored entries, move sensitive intelligence calls behind edge API boundaries, and keep every layer modular enough that future features—full-text search, tagging, custom themes, and rich formatting—slot in naturally without ever compromising simplicity, accessibility, or build speed.",
        }
    ].reverse();

    // Artificial Intelligence chronicle (~1000 chars per article)
    private ai_entries: JournalEntry[] = [
        {
            date: '2026-11-09',
            entry: 'Explored today how unified reasoning models change the way we design personal knowledge tools. Instead of treating AI as a noisy novelty widget bolted onto the side of an app, the real breakthrough arrives when a model acts as a calm, attentive archivist across months of personal notes. Using the `@google/genai` Interactions API allows prompts, context windows, and structured reflections to remain concise and deterministic. The discipline lies not in asking the model to invent grand answers out of thin air, but in supplying well-dated, honest source entries and inviting pattern recognition across time. Good AI architecture feels invisible: it surfaces connections you forgot you wrote three weeks ago, highlights recurring questions, and respects the boundary between machine synthesis and human judgment.',
        },
        {
            date: '2026-11-12',
            entry: 'Spent the evening studying agentic workflows and tool boundaries. An autonomous agent is only as trustworthy as the constraints and verification steps built around it. Whenever we give a model access to files, APIs, or external search, clear contracts matter far more than clever system prompts. Schema-validated outputs, explicit error paths, and read-before-write habits keep automated loops grounded in reality rather than plausible guesswork. I also noticed a useful parallel between spiritual discernment and model evaluation: fluency is never the same as truth. Before trusting any generated summary or code patch, we must inspect the underlying evidence, run real builds, and keep human stewardship firmly at the helm of every decision.',
        },
        {
            date: '2026-11-15',
            entry: 'Reflected on context engineering as the craft of modern software architecture. Large context windows are generous, yet throwing uncurated noise into a prompt still dilutes attention and blurs signal. Carefully curating chronological entries, giving each record an explicit ISO date, and setting clear expectations for brevity produces dramatically sharper answers. When building on Cloudflare Workers or Pages Functions later, keeping prompts modular and stateless will also make edge execution fast and cost-predictable. Every kilobyte of prompt structure should earn its place, guiding the model toward clarity, factual grounding, and concise, actionable insight rather than verbose filler.',
        },
        {
            date: '2026-11-19',
            entry: 'Tested multimodal and multi-turn patterns while thinking ahead about how this private sanctuary can evolve. Text chronicles are the foundation, yet future chapters will naturally weave together voice notes, architecture sketches, Scripture study outlines, and code diffs. Designing clean service interfaces today ensures we can route requests through secure edge boundaries tomorrow—whether backed by Gemini, local models, or Cloudflare AI gateways—without rewriting the UI components. Keeping secrets out of client bundles and behind server-side bindings remains non-negotiable as soon as the prototype moves beyond personal local passkeys.',
        },
        {
            date: '2026-11-23',
            entry: 'Thought deeply about the ethics and daily rhythm of working alongside AI as a missionary and developer. Speed is intoxicating: an assistant can scaffold ten components in seconds, yet hasty generation without architectural understanding creates brittle systems no one loves maintaining. The healthier rhythm is dialogue—thinking first in stillness, sketching clear boundaries, letting AI accelerate boilerplate and synthesis, and personally reviewing every joint and line. Used this way, artificial intelligence becomes a faithful workbench lamp rather than a replacement for craft, patience, or conscience.',
        },
        {
            date: '2026-11-27',
            entry: 'Reviewed the AI roadmap for this personal workspace before closing the week. The next step is not complexity for its own sake, but quiet reliability: structured prompt presets for study and engineering retrospectives, clean Markdown rendering for model reflections, and resilient error handling when keys or network paths fail. When intelligence tooling stays lightweight, transparent, and subordinate to real human purpose, every session inside the journal feels restorative and deeply productive.',
        },
    ].reverse();

    // School of Christ Kazakhstan chronicle (~1000 chars per article)
    private school_of_christ_entries: JournalEntry[] = [
        {
            date: '2026-11-07',
            entry: 'Reflected today on the calling and spiritual weight of the School of Christ in Kazakhstan. Across immense steppe distances—from bustling cities to quiet regional towns—believers hunger not for shallow entertainment, but for solid, Christ-centered teaching rooted in Scripture and tested in daily life. Training workers is never a quick seminar; it is slow, prayerful cultivation of character, doctrine, and perseverance. Every hour spent preparing clear outlines, translating faithfully, and guarding theological precision is an investment in leaders who will shepherd congregations long after any single visit ends. The vast horizon of Kazakhstan reminds me how small human strength is, and how steady the grace of God remains.',
        },
        {
            date: '2026-11-11',
            entry: 'Spent the morning reviewing study materials and praying for the students and pastors gathering in different regions of Kazakhstan. Cultural diversity, linguistic richness, and real-world pressures require teaching that is both uncompromising in biblical truth and deeply compassionate toward lived realities. In the School of Christ, knowledge is never detached from the altar: lessons on the cross, repentance, and the work of the Holy Spirit are meant to reshape homes, churches, and integrity in everyday labor. Recording these reflections helps keep my own heart anchored—reminding me that organization and digital tools exist only to serve living people and faithful ministry.',
        },
        {
            date: '2026-11-14',
            entry: 'A quiet evening of planning logistics, travel rhythms, and mentorship follow-ups for upcoming sessions. Coordinating across regions in Kazakhstan teaches patience, hospitality, and flexibility when plans shift unexpectedly. Yet behind every schedule sits a simple mandate: stand beside local servants, listen attentively to their burdens, and pass on sound teaching that equips them to teach others as well. True multiplication happens when dependency on a visiting teacher gives way to mature, prayerful local leadership rooted directly in the Word of God.',
        },
        {
            date: '2026-11-18',
            entry: 'Meditation on endurance in ministry. Visible moments of encouragement are sweet, but the true strength of the School of Christ is forged in unseen faithfulness—early morning prayer, careful study of tough passages, and gentle persistence when progress feels slow. Across Kazakhstan, small fellowships often carry heavy responsibilities with limited resources. Building a culture of mutual encouragement, sound doctrine, and unhurried fellowship gives weary workers fresh courage to hold fast without compromise.',
        },
        {
            date: '2026-11-22',
            entry: 'Explored how clean web tools and structured archives can quietly support teaching and discipleship across wide distances. When study notes, bilingual outlines, and prayer reflections are organized clearly and reliably—accessible even over modest connections—students and mentors can revisit foundational lessons anytime. Technology can never replace face-to-face fellowship or the laying on of hands in prayer, yet thoughtful craftsmanship removes friction so teachers can focus on souls rather than scattered files.',
        },
        {
            date: '2026-11-26',
            entry: 'Closing this chapter with deep gratitude for every faithful brother and sister laboring in Kazakhstan. Watching quiet seeds of Scripture take root in sincere hearts is the highest privilege a servant can witness. My prayer going forward is simple: keep our doctrine pure, our hearts tender, our schedules uncluttered, and our minds ready to serve both in the classroom and through clean, dependable tools built with joy and humility.',
        },
    ].reverse();

}
