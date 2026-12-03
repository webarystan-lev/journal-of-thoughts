# DEVELOPMENT — Journal of Thoughts

## Требования

- Node.js 22+ (в проекте `engines`: `^22.22.3 || ^24.15.0 || >=26.0.0`), npm ≥ 10.
- Аккаунт Convex (dev-deployment уже создан: `robust-cormorant-42`).
- Аккаунт Cloudflare + API token для Workers AI (remote binding в dev) и деплоя.

## Установка

```bash
npm install
npx convex dev   # создаёт .env.local (CONVEX_DEPLOYMENT, CONVEX_URL) при первом запуске
```

## Конфигурация

### `.dev.vars` (локальные секреты Worker'а, не коммитится)

```
GEMINI_API_KEYS=key1,key2        # через запятую — ротация
ANTHROPIC_API_KEY=...
MISTRAL_API_KEY=...
CLOUDFLARE_ACCOUNT_ID=...
CLOUDFLARE_API_TOKEN=...         # нужен wrangler для remote AI binding и деплоя
CLOUDFLARE_GATEWAY_ID=...        # зарезервировано под AI Gateway
CONVEX_URL=...                   # справочно; фронт берёт URL из environment.ts
```

### `src/environments/environment.ts`

`convexUrl` — URL Convex deployment. Сейчас dev (`robust-cormorant-42.eu-west-1.convex.cloud`). Для прода — заменить или вынести в `environment.prod.ts` + `fileReplacements` в `angular.json`.

## Запуск (локальная разработка)

Нужны **два процесса** — фронтенд и API живут на разных портах:

```bash
npm start            # терминал 1: Angular → http://localhost:4200
npm run worker:dev   # терминал 2: wrangler dev → http://localhost:8787
npx convex dev       # терминал 3 (опционально): синк функций Convex при правках convex/
```

### Почему два процесса

`ng serve` — это только статика + dev-proxy. В `angular.json` настроен `proxy.conf.json`: все запросы `/api/*` с :4200 пересылаются на `http://localhost:8787`, где их обслуживает Worker (`worker/index.ts`: `/api/auth/*`, `/api/ai/ask`). Если Worker не запущен, прокси получает `ECONNREFUSED` и в консоли ng serve сыплются `http proxy error` — внешний вид «не могу войти», хотя фронт работает.

Проверка, что API жив: `curl http://localhost:8787/api/health` → `{"ok":true}`.

### Почему `worker:dev` сам экспортирует `.dev.vars`

`wrangler dev` читает `.dev.vars` для bindings, но **не экспортирует их в `process.env`**. А remote AI binding (`env.AI` в `wrangler.toml`) поднимает отдельную прокси-сессию к Cloudflare, которой нужен `CLOUDFLARE_API_TOKEN` именно в окружении процесса — иначе wrangler падает с `Failed to start the remote proxy session`. Поэтому скрипт `worker:dev` начинается с `set -a; . ./.dev.vars; set +a`, что экспортирует все переменные из файла перед запуском wrangler (значения в `.dev.vars` без пробелов/кавычек — формат подходит для source).

Либо один процесс вместо двух: `npm run build && npm run worker:dev` — Worker отдаст и статику, и API на :8787 (тогда фронт открывать на :8787, а не :4200).

## Проверки

```bash
npm run build                 # Angular production build
npx wrangler deploy --dry-run # бандл Worker'а без деплоя
npx convex run entries:list '{"journalId":"short"}'   # проверка данных
```

## Структура

```
convex/
  schema.ts        # таблица entries + journalIdValidator
  entries.ts       # list / add / update / remove / seed
src/
  app/             # Angular-компоненты (app, journal, entry, colorful-text)
  app/journal-entries.ts   # сервис: Convex-клиент + кэш + seed-fallback
  app/markdown.pipe.ts     # marked + DOMPurify
  shared/models.ts         # реестр моделей (общий с Worker'ом)
  environments/environment.ts
worker/
  index.ts         # роутинг: /api/ai/ask, /api/auth/*, ASSETS fallback
  auth.ts          # Web Crypto порт auth.js: HMAC-cookie, rate limit, same-origin
scripts/
  export-seed.mjs  # выгрузка зашитых записей → JSON для entries:seed
wrangler.toml      # Worker config (assets + AI binding)
proxy.conf.json    # /api → :8787 для ng serve
```

## API Worker'а

| Метод | Путь | Описание |
| --- | --- | --- |
| POST | `/api/auth/login` | `{key}` → проверка + `Set-Cookie: journal_session` |
| POST | `/api/auth/logout` | сброс cookie |
| GET | `/api/auth/session` | `{authenticated}` |
| POST | `/api/ai/ask` | `{prompt, model, grounding?}` → `{text}` (нужна сессия) |
| GET | `/api/health` | `{ok:true}` |

## Convex

- Таблица `entries`: `journalId` (`short|long|ai|school-of-christ`), `date` (string), `body` (Markdown), `createdAt`, `updatedAt`; индексы `by_journal`, `by_created`.
- Сид: `node scripts/export-seed.mjs > /tmp/seed.json && npx convex run entries:seed "$(cat /tmp/seed.json)"` — уже выполнено (24 записи).
- Ретенция 90 дней: cron `prune-old-entries` (`convex/crons.ts`, ежедневно 03:00 UTC) удаляет записи с `createdAt` старше 90 дней через `entries:prune` (батчи по 200, self-scheduling). **Pinned-записи (`pinned: true`) не удаляются.** Разовый запуск: `npx convex run entries:prune`. Архивы не ведутся — долгосрочное хранение в PIM (citadel-oracle).
- Таблица `pins` — закреплённые Q&A (вопрос/ответ/модель, per journal): `pins:list/add/remove`. Живёт в Convex постоянно, в отличие от session-истории.
- Внимание: функции публичные — любой со знанием URL deployment может читать/писать. Защита — следующий шаг (Convex Auth или ключ в аргументах).

## Деплой

```bash
npx convex deploy                 # схема+функции в prod
npm run build && npm run worker:deploy   # SPA + Worker
npx wrangler secret put GEMINI_API_KEYS # и др. ключи провайдеров
```

Workers Builds (Git-кнопка в README) — альтернативный CI-деплой.

## Известные проблемы / TODO

- Convex-функции без авторизации (см. выше).
- Anthropic/Mistral ключи вернули billing-ошибки (402/credit balance) — провайдеры не работают до пополнения.
- Имена `citagel-academy` в `angular.json`/outputPath — легаси, можно переименовать в `journal-of-thoughts` (поправить `outputPath` и `wrangler.toml` assets dir).
- `package.json.bak`, `src/styles.css.bak` — мусорные файлы, удалить.
