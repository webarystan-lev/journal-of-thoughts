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

Два процесса:

```bash
npm start            # Angular → http://localhost:4200 (прокси /api → :8787)
npm run worker:dev   # wrangler dev → http://localhost:8787
```

`wrangler dev` читает `.dev.vars` автоматически. AI binding — remote: для него в окружении процесса wrangler нужен `CLOUDFLARE_API_TOKEN` (можно сделать `set -a; . ./.dev.vars; set +a; npx wrangler dev`, но строка `VITE_CONVEX_URL` в `.dev.vars` сейчас битая — поправить на `VITE_CONVEX_URL=...` или удалить).

Либо один процесс: `npm run build && npm run worker:dev` — Worker отдаст и статику, и API на :8787.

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

- Таблица `entries`: `journalId` (`short|long|ai|school-of-christ`), `date` (string), `body` (Markdown), `createdAt`, `updatedAt`; индекс `by_journal`.
- Сид: `node scripts/export-seed.mjs > /tmp/seed.json && npx convex run entries:seed "$(cat /tmp/seed.json)"` — уже выполнено (24 записи).
- Внимание: функции публичные — любой со знанием URL deployment может читать/писать. Защита — следующий шаг (Convex Auth или ключ в аргументах).

## Деплой

```bash
npx convex deploy                 # схема+функции в prod
npm run build && npm run worker:deploy   # SPA + Worker
npx wrangler secret put GEMINI_API_KEYS # и др. ключи провайдеров
```

Workers Builds (Git-кнопка в README) — альтернативный CI-деплой.

## Известные проблемы / TODO

- `.dev.vars`: строка `VITE_CONVEX_URL...` без `=` — исправить.
- Convex-функции без авторизации (см. выше).
- Anthropic/Mistral ключи вернули billing-ошибки (402/credit balance) — провайдеры не работают до пополнения.
- Имена `citagel-academy` в `angular.json`/outputPath — легаси, можно переименовать в `journal-of-thoughts` (поправить `outputPath` и `wrangler.toml` assets dir).
- `package.json.bak`, `src/styles.css.bak` — мусорные файлы, удалить.
