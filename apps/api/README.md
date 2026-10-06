# AutoRide API — how the backend is organized

Plain **Express 5 + TypeScript**. If you know Express, you know this — there are
just a few conventions so the code stays easy to grow.

## Folder map

```
src/
  server.ts          starts HTTP + Socket.IO, graceful shutdown
  app.ts             Express app: middlewares + mounts every router under /api/v1
  container.ts       creates every repository/service/controller once and wires them
  config/env.ts      reads .env, validates it with zod, exports `config`
  common/            shared Express stuff: errors, middleware (auth, rate limit,
                     idempotency, error handler), openapi docs helper, utils
  infrastructure/    talking to the outside world: prisma, redis, logger, event bus,
                     socket.io, BullMQ queues, maps (OSRM), SMS, S3 storage
  modules/<feature>/ one folder per feature (auth, users, riders, drivers, vehicles, admin…)
```

## Inside a feature module

```
modules/drivers/
  drivers.routes.ts       URLs + middleware (requireAuth, requireRole) + Swagger docs
  drivers.controller.ts   (req, res): validate input with zod -> call service -> res.json()
  drivers.service.ts      business rules (no req/res here, throws AppError on problems)
  drivers.repository.ts   the ONLY place with Prisma queries for this module's tables
  drivers.schemas.ts      zod schemas = validation + TypeScript types + API docs
  drivers.rules.ts        pure functions (status rules, checklists) — easy to unit test
  drivers.listeners.ts    reacts to events from other modules
  __tests__/              unit tests
```

A request flows: **route → controller → service → repository → database**.
Any error thrown anywhere ends up in `common/middleware/error-handler.ts`, which
always responds `{ "error": { "code", "message", "details?", "requestId" } }`.

## The 4 rules that keep it scalable

1. **Controllers are thin.** Validation + calling one service method. No logic.
2. **Only repositories touch Prisma.** Services call repositories.
3. **Modules don't touch each other's tables.** The drivers module calls
   `usersService.getById()` — it never queries the `users` table itself.
4. **Side effects go through events.** `usersService` publishes `users.registered`;
   the riders/drivers modules subscribe and create profiles. Event names and
   payloads live in `infrastructure/event-bus.ts`.

Because of 2–4, any module can later be moved into its own service.

## Adding a new feature (checklist)

1. `modules/<name>/` with schemas → repository → service → controller → routes
2. Wire it in `container.ts` (`new XRepository(db)`, `new XService(...)`, `new XController(...)`)
3. Mount the router in `app.ts`: `api.use(createXRouter(controllers.x, requireAuth))`
4. New error codes → `packages/types/src/errors.ts` + translations in `packages/i18n`
5. Unit tests in `__tests__/`, flow tests in `test/*.e2e.test.ts`

## Scripts

| Command | What |
|---|---|
| `pnpm dev` | run with auto-reload (tsx watch) |
| `pnpm test` | unit tests (no Docker) |
| `pnpm test:e2e` | end-to-end tests (needs `pnpm infra:up`) |
| `pnpm prisma:migrate` | create/apply a migration after editing `prisma/schema.prisma` |
| `pnpm prisma:studio` | browse the database in the browser |
| `pnpm build && pnpm start` | production build |
