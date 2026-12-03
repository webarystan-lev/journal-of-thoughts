# STATUS_PROJECT — Journal of Thoughts

**Дата:** 2026-12-03 · **Ветка:** main

## Production

- **URL:** https://journal.dessyatykh.workers.dev
- **Worker:** `journal` (Cloudflare Workers + Static Assets, SPA fallback)
- **Деплой:** Workers Builds из GitHub (build: `npm run build`, deploy: `npx wrangler deploy`)
- **Convex:** dev-deployment `robust-cormorant-42` (prod не разворачивали)

## Проверено

| Область | Статус | Детали |
| --- | --- | --- |
| Angular build | ✅ | `npm run build` чисто (budget-варнинги) |
| Convex | ✅ | схема + функции, 24 seed-записи (6×4 тома) |
| Auth (прод) | ✅ | login → HMAC-cookie → session → ask; curl проверен |
| Gemini 2.5 Flash | ✅ | **UI end-to-end проверен в браузере** — ответ на пресет-вопрос по записям получен |
| Workers AI (Llama-3.3-70b) | ✅ | curl-проверка ранее |
| Секреты в проде | ✅ | `GEMINI_API_KEYS`, `ANTHROPIC_API_KEYS`, `MISTRAL_API_KEYS` через `wrangler secret put` |

## Не проверено / ограничения

- Остальные модели в UI (Claude, Mistral, CF-модели, Gemini grounding) — не прогонялись в браузере.
- Anthropic/Mistral: ключи рабочие в других проектах, но API вернул billing-ошибки — вероятно, в `.dev.vars` лежат ключи без API-бюджета/кредитов или для другого endpoint.
- Пропуск = **только первый** ключ из `GEMINI_API_KEYS` (3 ключа в списке, сверка с первым).
- Convex-функции публичные — записи доступны по URL deployment без ключа (следующий шаг: `JOURNAL_KEY` или Convex Auth).
- `environment.ts` → dev-Convex; для prod нужен `npx convex deploy` + смена URL.

## ⏸ ТОЧКА ОСТАНОВА — 03.12.2026 (после рестарта)

**Незакоммиченные изменения в рабочем дереве** (коммит после повторного теста Льва):

- `package.json` — `worker:dev` теперь сам экспортирует `.dev.vars` (`set -a; . ./.dev.vars; set +a`) — фикс «Failed to start the remote proxy session».
- `README.md`, `DEVELOPMENT.md` — порядок запуска (2 процесса), причина ECONNREFUSED, ретенция, pins.
- `convex/schema.ts` — `entries.pinned` (optional) + таблица `pins` + индекс `by_created`.
- `convex/entries.ts` — `update` с опциональными полями, `prune` (ретенция 90 дней, pinned исключены).
- `convex/crons.ts` — daily cron `prune-old-entries` 03:00 UTC.
- `convex/pins.ts` — list/add/remove закреплённых Q&A.
- `src/app/journal-entries.ts` — `pinned`, `PinnedQA`, pinsCache, toggleEntryPin/pinAnswer/unpinAnswer.
- `src/app/journal.component.ts` + `src/styles.css` — pin-кнопки (записи, Q&A, текущий ответ), секция «📌 Pinned», Unpin, toggle-подсветка в Session Q&A.

**Уже запушено в Convex dev** (`robust-cormorant-42`): схема, индексы, все функции — `npx convex dev --once` выполнен. `npm run build` ✅, `npx tsc --noEmit` ✅.

**Проверено вручную:** login через curl → 200 + cookie; `pins:list` → данные; в БД 1 pin (long), 2 pinned-записи (long). Rate limit логина 5/15мин — после рестарта wrangler счётчик чистый.

**После рестарта Льва:** финальный тест pin/unpin в браузере → коммит (Devin) → push (Лев).

## ⏸ ТОЧКА ОСТАНОВА — 02.12.2026 (конец дня)

**Production работает:** https://journal.dessyatykh.workers.dev — журнал развёрнут, Gemini 2.5 Flash проверен в браузере, секреты провайдеров загружены.

### План на следующую сессию (поручение Льва Николаевича)

1. **Вернуться к `journal-buddy-2.0`** (`/home/lev/Проекты/GitHub-dessyatykh@gmail.com/journal-buddy-2.0`, Vercel + Angular) и **подключить его к той же Convex-базе**, что и journal-of-thoughts (`robust-cormorant-42`).
2. Итог: **два разных журнала на одной базе** — разнесены по ресурсам (Vercel vs Cloudflare Workers) для подстраховки и будут «одеваться» по-разному.
3. Один журнал → в **PIM** (Personal Information Manager), второй → во что-то ещё — **жду предложений Льва** по второму направлению.
4. Напоминание: у Льва уже есть **два AI-чата на TanStack** — один на Vercel, один на Netlify — разные фронты, одна БД. Аналогичная модель «разные интерфейсы — одна база».
5. Отложенные задачи journal-of-thoughts: закрыть Convex (`JOURNAL_KEY`), принять любой из ключей `GEMINI_API_KEYS` как пропуск, Convex prod + `environment.prod.ts`, чистка `citagel-academy`/`.bak`.

## Следующие действия

1. Прогнать остальные модели в UI.
2. Закрыть Convex (вариант A: `JOURNAL_KEY` в env + проверка в функциях).
3. Опционально: принимать любой из ключей списка как пропуск.
4. Convex prod deployment + `environment.prod.ts`.
5. Убрать легаси `citagel-academy`, `.bak`-файлы.
