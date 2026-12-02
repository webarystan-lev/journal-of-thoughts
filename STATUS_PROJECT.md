# STATUS_PROJECT — Journal of Thoughts

**Дата:** 2026-12-02 · **Ветка:** main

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

## Следующие действия

1. Прогнать остальные модели в UI.
2. Закрыть Convex (вариант A: `JOURNAL_KEY` в env + проверка в функциях).
3. Опционально: принимать любой из ключей списка как пропуск.
4. Convex prod deployment + `environment.prod.ts`.
5. Убрать легаси `citagel-academy`, `.bak`-файлы.
