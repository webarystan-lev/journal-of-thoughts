# Journal of Thoughts

Личный «Журнал мыслей» Льва Николаевича — приватный дневник на **Angular 22** с ИИ-аналитикой по записям через мультипровайдерный шлюз на **Cloudflare Workers** и хранением записей в **Convex**.

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/webarystan-lev/journal-of-thoughts)

> Деплой: `npm run build && npm run worker:deploy` (или кнопка выше — Workers Builds).

---

## Возможности

- **4 тома летописи** — Shekhinah Mission, Web Development, Artificial Intelligence, School of Christ Kazakhstan.
- **Markdown-записи** — создание с живым предпросмотром, редактирование и удаление.
- **Хранение в Convex** — типизированная схема `entries` (journalId, date, body-Markdown, timestamps), realtime-готовая.
- **ИИ-вопросы по записям** — 15 моделей четырёх провайдеров: Google Gemini (с Google Search grounding — выход в интернет), Anthropic Claude, Mistral AI, Cloudflare Workers AI.
- **История Q&A** — вопросы и ответы хранятся в `sessionStorage` до конца сессии.
- **Авторизация** — личный пропуск = API-ключ Gemini; сервер сверяет его (timing-safe), проверяет валидность у Google и выдаёт HMAC-cookie `journal_session` на 8 часов. Rate limit на логин, same-origin проверка.
- **Секреты на сервере** — ключи провайдеров живут в `.dev.vars` / Worker secrets и никогда не попадают в клиентский бандл.

## Архитектура

```
Браузер (Angular SPA, zone.js, signals)
   │  /api/*  (same-origin)
   ▼
Cloudflare Worker (worker/index.ts)
   ├── /api/auth/login|logout|session  → HMAC-cookie сессия (worker/auth.ts)
   ├── /api/ai/ask                     → роутер провайдеров (Gemini/Claude/Mistral/Workers AI)
   └── /*                              → Static Assets (dist/citagel-academy/browser, SPA fallback)

Convex (convex/) — таблица entries: list / add / update / remove / seed
```

- Единый реестр моделей: `src/shared/models.ts` (общий для Angular и Worker).
- Провайдеры Worker'а: `handleGoogle` (generateContent + `google_search`), `handleAnthropic` (`/v1/messages`), `handleMistral` (chat/completions), `handleWorkersAi` (`env.AI.run`) — все с ротацией ключей через запятую и retry на 429/503.

## Стек

Angular 22 · TypeScript 6 · Tailwind CSS 4 · marked + DOMPurify · Convex 1.51 · Cloudflare Workers (Wrangler 4) · Workers AI · Gemini / Claude / Mistral API.

## Быстрый старт

```bash
npm install

# Convex (один раз): npx convex dev — логин, создание проекта, .env.local

# Терминал 1 — фронтенд (прокси /api → :8787)
npm start

# Терминал 2 — Worker API (сам подгружает .dev.vars)
npm run worker:dev

# Терминал 3 (опционально, для правок convex/) — синк функций Convex
npx convex dev
```

Открыть http://localhost:4200, ввести личный пропуск (ключ Gemini), выбрать том.

> **Порядок важен:** `ng serve` только проксирует `/api` на `localhost:8787` — реальный API живёт в Worker'е. Если `worker:dev` не запущен, логин падает с `ECONNREFUSED` / `http proxy error` в консоли ng serve. Сначала подними Worker, потом логинься.

Полная инструкция: [DEVELOPMENT.md](DEVELOPMENT.md). Текущее состояние: [STATUS_PROJECT.md](STATUS_PROJECT.md).

## Скрипты

| Команда | Назначение |
| --- | --- |
| `npm start` / `npm run dev` | Angular dev-сервер (:4200, прокси `/api` → :8787) |
| `npm run build` | Продакшен-сборка → `dist/citagel-academy/browser` |
| `npm run worker:dev` | `wrangler dev` — Worker + assets (:8787), сам экспортирует `.dev.vars` |
| `npm run worker:deploy` | `wrangler deploy` — публикация Worker'а |
| `npm run convex:dev` | `npx convex dev` — синхронизация функций Convex |
| `npm run convex:deploy` | `npx convex deploy` — прод-публикация Convex |
| `node scripts/export-seed.mjs` | Выгрузка зашитых записей в JSON для сида |

## Развёртывание

1. `npx convex deploy` — опубликовать схему/функции Convex (prod).
2. Обновить `src/environments/environment.ts` → prod `CONVEX_URL` (или завести `environment.prod.ts` + fileReplacements).
3. `npm run build && npm run worker:deploy` — собрать SPA и задеплоить Worker.
4. Секреты провайдеров: `npx wrangler secret put GEMINI_API_KEYS` (и аналогично `ANTHROPIC_API_KEYS`, `MISTRAL_API_KEYS`) — `.dev.vars` в прод не попадает.

## Переменные окружения

`.dev.vars` (локально, в .gitignore): `GEMINI_API_KEYS`, `ANTHROPIC_API_KEY`, `MISTRAL_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_GATEWAY_ID`.

`.env.local` (генерируется `convex dev`): `CONVEX_DEPLOYMENT`, `CONVEX_URL`, `CONVEX_SITE_URL`.

---

> «Всякое писание богодухновенно и полезно» (2 Тим. 3:16) — а всякая честная запись, сохранённая в тишине и доступная в нужный час, становится светом для следующих строк.

Как говорил блаженный Августин: *«Внутренний человек обновляется, когда внешний обновляется разумом»*. Журнал — это и есть тот внутренний человек, который со временем обретает вид.
