# STATUS_PROJECT — Journal of Thoughts

**Дата:** 2026-12-02 · **Ветка:** main (коммитов пока нет — всё untracked)

## Проверено локально

| Область | Статус | Детали |
| --- | --- | --- |
| Angular build | ✅ | `npm run build` — успешно, только budget-варнинги |
| Convex schema+functions | ✅ | `convex dev` подключён, dev-deployment `robust-cormorant-42` |
| Seed данных | ✅ | 24 записи залиты (6 × 4 тома), `entries:list` проверен |
| Worker bundle | ✅ | `wrangler deploy --dry-run` — 9.58 KiB, bindings AI+ASSETS |
| Auth flow | ✅ | curl: login(ok/401/429-guard) → cookie → session → ask с cookie → 401 без cookie |
| Gemini (2.5 flash/lite) | ✅ | ответ через `/api/ai/ask` |
| Workers AI (Llama-3.3-70b) | ✅ | ответ через `/api/ai/ask` |
| Gemini grounding (web) | ⚠️ | `gemini-3-flash-preview` вернул 429 quota — transient |
| Anthropic Claude | ❌ | `credit balance is too low` — нужен баланс на аккаунте |
| Mistral | ❌ | `billing_no_api_budget_configured` (402) — нужен API-бюджет |
| UI в браузере | ❌ | Не проверялся end-to-end (ввод пропуска → том → вопрос) |

## Не проверено

- Полный UI-флоу в браузере (ng serve + wrangler dev + ввод ключа).
- Продакшен-деплой Worker'а и prod-окружение Convex.
- Workers Builds / Git-интеграция.

## Блокеры

1. Биллинг Anthropic и Mistral — на стороне провайдеров.
2. Convex-функции публичны (записи читает/пишет любой со знанием URL) — нужна защита до публичного деплоя.
3. `.dev.vars` строка 7 битая (`VITE_CONVEX_URL` без `=`).

## Следующие действия

1. Развернуть: `wrangler.toml` готов → `npm run build && npm run worker:deploy` + `npx convex deploy` + `wrangler secret put` для ключей.
2. Доработать `environment.ts` под prod Convex URL.
3. Защита Convex (Convex Auth / ключ).
4. Убрать легаси-имена `citagel-academy`, удалить `.bak`-файлы.
5. Переименовать/дополнить модели по мере пополнения биллинга провайдеров.
