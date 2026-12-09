# Porobook

Booking and payments for independent nail techs. A tech shares one link from their Instagram or TikTok bio; a client taps it, picks a service and a time, pays a deposit and is booked, in a browser, with no app and no account. The money goes to the tech's own Stripe account.

- **Live:** https://porobook.com (invite-only beta gate is on)
- **Status and what is left before beta:** [`docs/STATUS.md`](docs/STATUS.md)
- **How it works, with diagrams:** [`docs/topology.md`](docs/topology.md)
- **Working from a second machine:** [`docs/dev-setup.md`](docs/dev-setup.md), [`docs/HANDOFF-WINDOWS.md`](docs/HANDOFF-WINDOWS.md)

The repo is still named `NailBook_App` and the packages are `@nailbook/*`. The product is Porobook.

## Where it stands (2026-12-09)

The product is built and deployed. `main` auto-deploys to Vercel. The public booking flow, provider dashboard, onboarding wizard, Stripe Connect payouts and invite links all exist. What is left before a real provider can take a real deposit is mostly account work: a Clerk production instance, Stripe live activation, and confirming the production Redis, worker, email domain and storage settings. The ordered list is in [`docs/STATUS.md`](docs/STATUS.md).

## What it does for people

```mermaid
flowchart LR
  Client["Client: books and pays a deposit from a link, no app"] --> Porobook["Porobook: booking page, payments, reminders, dashboard"]
  Porobook --> Provider["Nail tech: fewer no-shows, paid to their own Stripe, clients and income in one place"]
```

| Who | What they get |
|---|---|
| Client | Three-step booking in the browser. Card, Apple Pay, Google Pay, Cash App Pay or cash. Reschedule and cancel from a link in the email. Waitlist when a day is full |
| Nail tech | A profile and booking page for their bio. Deposits (flat or percent) that cut no-shows. Automatic reminders. Client directory, income view, CSV exports. Paid directly through Stripe Connect |
| Porobook | An application fee per card charge once switched on (`PLATFORM_FEE_BPS` in `apps/web/src/lib/connect.ts`, 0 during beta) |

## How it is built

```mermaid
flowchart TB
  Browser["Browser"] --> Web["apps/web on Vercel: Next.js pages + API, Clerk middleware"]
  Web --> DB[("Neon Postgres via Prisma")]
  Web --> Cache[("Upstash Redis: cache, rate limits")]
  Web --> Queue[("Queue Redis: BullMQ")]
  Queue --> Worker["apps/worker on Railway: reminders, follow-ups, exports, cleanup"]
  Worker --> DB
  Web <--> Stripe["Stripe Checkout + Connect, webhooks"]
  Web --> Mail["Resend email, Twilio SMS"]
  Worker --> Mail
  Browser --> R2[("Cloudflare R2 uploads")]
```

The full topology, the booking sequence, the money flow, the appointment state machine and the access gate are in [`docs/topology.md`](docs/topology.md).

| Layer | Technology |
|---|---|
| Monorepo | pnpm 9.15 + Turborepo, Node 22 |
| Web | Next.js 15.5, React 19, TypeScript 5.7, Tailwind |
| Worker | Node + BullMQ, Docker image, Railway |
| Database | PostgreSQL on Neon, Prisma 6, 29 models, migrations in `packages/db/prisma/migrations` |
| Cache and rate limits | Upstash Redis (REST) |
| Job queue | Redis over TCP (`QUEUE_REDIS_URL`) |
| Auth | Clerk |
| Payments | Stripe Checkout, Stripe Connect Standard with direct charges |
| Email / SMS | Resend / Twilio |
| Storage | Cloudflare R2 |
| Errors | Sentry (web and worker) |
| Hosting | Vercel (web), Railway (worker) |
| Mobile | Expo app in `apps/mobile`, stubbed and deferred |

```
apps/
  web/       Next.js: public booking, provider dashboard, onboarding, all API routes
  worker/    BullMQ jobs: reminders, follow-ups, exports, cleanup, push receipts, notification retry
  mobile/    Expo app (deferred)
packages/
  db/        Prisma schema, migrations, seed
  shared/    Zod validators, types, constants
  config/    Shared tsconfig and ESLint
scripts/     beta-invite.mjs, pre-launch-check.sh
docs/        Status, topology, specs, playbook, audits
```

## What is in the product

The complete inventory is [`FEATURES.md`](FEATURES.md); the endpoint list is [`docs/api-reference.md`](docs/api-reference.md).

- **Public booking** (`/:slug`, `/:slug/book`): profile with portfolio, services and reviews; time selection; add-ons with group rules; intake questions; coupons; deposit by Stripe Checkout or cash; recurring bookings; confirmation page.
- **After booking**: manage link to reschedule or cancel (`/:slug/manage/:token`), balance payment (`/:slug/pay/:id`), tip (`/:slug/tip/:id`), feedback (`/:slug/feedback/:id`), public reviews.
- **Waitlist**: per slot and per day, notified when a cancellation frees time.
- **Books open and close**: scheduled opening with a countdown, configurable booking window.
- **Provider dashboard** (`/dashboard`): today, calendar, appointment detail with full event log, history, clients, services and add-ons, availability and time off, money, payouts, portfolio, waitlist, feedback, message templates, reminders, coupons, exports, profile.
- **Onboarding wizard** (`/onboarding`): type of work, name and slug, photo and bio, first service, hours, review. The dashboard is gated until it is finished, then a checklist walks the provider through connecting Stripe and sharing the link.
- **Explore** (`/explore`): provider discovery with filters and a map.
- **Notifications**: email and SMS from provider-editable templates, sent by the API on booking events and by the worker for reminders and follow-ups.
- **Beta gate**: `NEXT_PUBLIC_LAUNCH_MODE=landing | invite | (unset)`; invite links from `pnpm beta:invite`.

## Run it locally

Full instructions, including a second machine and Windows notes, are in [`docs/dev-setup.md`](docs/dev-setup.md).

```bash
git clone git@github.com:hivenodee/NailBook_App.git nailbook
cd nailbook
corepack enable && corepack prepare pnpm@9.15.0 --activate
pnpm install
pnpm db:generate

cp apps/web/.env.local.example apps/web/.env.local      # then fill it in
cp apps/worker/.env.example apps/worker/.env            # then fill it in

pnpm --filter web dev        # http://localhost:3000
pnpm --filter worker dev     # needs a local Redis
```

Every variable is explained in `apps/web/.env.local.example` and `apps/worker/.env.example`. The web app requires these (`apps/web/src/lib/env.ts`), plus `DIRECT_URL` for Prisma migrations:

```
DATABASE_URL  NEXT_PUBLIC_APP_URL
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY  CLERK_SECRET_KEY
STRIPE_SECRET_KEY  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY  STRIPE_WEBHOOK_SECRET
```

Everything else is optional in code and degrades quietly, which is convenient in development and dangerous in production: without `REDIS_URL` and `REDIS_TOKEN` there is no rate limiting, without the worker there are no reminders, without `RESEND_API_KEY` emails are only logged. The table of what breaks without what is in [`docs/topology.md`](docs/topology.md).

Local Stripe webhooks:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe   # copy the whsec_ into apps/web/.env.local
```

Test card `4242 4242 4242 4242`, any future expiry, any CVC.

## Commands

```bash
pnpm --filter web exec tsc --noEmit   # type check (run before every push)
pnpm --filter web test                # unit tests (vitest)
pnpm build                            # build everything
pnpm db:migrate                       # create and apply a migration in development
pnpm db:migrate:deploy                # apply migrations in production
pnpm db:studio                        # Prisma Studio on :5555
pnpm beta:invite create --label "Name" [--uses 1] [--days 30]
pnpm beta:invite list
pnpm beta:invite revoke <code>
pnpm prelaunch                        # environment checklist
```

Schema changes go through migrations, not `db push`. The local env files point at the same Neon database production uses; do not run destructive Prisma commands against it.

## Deploying

- **Web:** push to `main`. Vercel builds `apps/web` (`apps/web/vercel.json`). Commits must be authored by the Vercel account's email or the Hobby plan blocks the deploy. Environment variables live in Vercel.
- **Worker:** `railway up` from the repo root (`railway.json` points at `apps/worker/Dockerfile`). Needs `DATABASE_URL`, a TCP `REDIS_URL`, and the email, SMS and storage variables.
- **Database:** `pnpm db:migrate:deploy` against production before deploying code that needs a new migration.
- **Stripe:** two webhook endpoints on `/api/webhooks/stripe`, one for the platform and one listening on connected accounts, each with its own signing secret.

## Rules for changing the code

The binding rules are in [`CLAUDE.md`](CLAUDE.md). The ones that matter most: every query scoped by `providerId`; every status or payment change writes an event; money in integer cents; no hard deletes of appointments or payments; external clients created lazily; cache invalidated on anything that changes availability.

## Documentation map

| Doc | Use it for |
|---|---|
| [`docs/STATUS.md`](docs/STATUS.md) | Current state, verified facts, the close-out list. Updated every session |
| [`docs/topology.md`](docs/topology.md) | Value, architecture, booking sequence, states, access gate |
| [`docs/dev-setup.md`](docs/dev-setup.md) | Running it on a machine |
| [`docs/HANDOFF-WINDOWS.md`](docs/HANDOFF-WINDOWS.md) | Prompt to start a Claude Code session on the PC |
| [`CLAUDE.md`](CLAUDE.md) | Coding rules |
| [`docs/product-spec.md`](docs/product-spec.md) | V1 scope |
| [`docs/architecture.md`](docs/architecture.md) | Original architecture decisions and data model (February; see topology for the current picture) |
| [`FEATURES.md`](FEATURES.md) | Everything built |
| [`docs/launch-playbook.md`](docs/launch-playbook.md) | The long-form launch plan: legal, business, recruiting |
| [`docs/claude-project/`](docs/claude-project/) | Product, marketing and decision notes |
| [`docs/beta-readiness.md`](docs/beta-readiness.md), [`docs/v1-audit.md`](docs/v1-audit.md), [`docs/audit-report.md`](docs/audit-report.md) | Past audits |

## License

Private. All rights reserved.
