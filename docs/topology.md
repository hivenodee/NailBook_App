# How Porobook works

Two views of the same system: who gets what out of it, and how the parts connect. Diagrams are Mermaid and render on GitHub. Everything here was read from the code at `bbf796b` (2026-12-09).

## 1. Value

A nail tech shares one link. A client books and pays a deposit from that link in a browser, with no app and no account. The money goes to the tech's own Stripe account.

```mermaid
flowchart LR
  subgraph Client
    C1["Sees the link in an Instagram or TikTok bio"]
    C2["Books and pays a deposit in the browser, no app, no account"]
    C3["Gets confirmation, reminders, a link to reschedule or cancel"]
  end

  subgraph Porobook
    P1["Public profile and booking page"]
    P2["Deposits, balance, tips, coupons"]
    P3["Reminders, waitlist, follow-ups"]
    P4["Dashboard: today, calendar, clients, money"]
  end

  subgraph Provider["Nail tech"]
    T1["One link replaces booking by DM"]
    T2["Deposit up front, fewer no-shows"]
    T3["Paid into their own Stripe account"]
    T4["Client list and income in one place"]
  end

  C1 --> P1
  C2 --> P2
  P3 --> C3
  P1 --> T1
  P2 --> T2
  P2 --> T3
  P4 --> T4
```

What each side gets:

| Who | What they get | Where it lives |
|---|---|---|
| Client | Booking in three steps without installing anything; card, Apple Pay, Google Pay, Cash App Pay or cash; self-service reschedule and cancel; waitlist when a day is full | `/:slug`, `/:slug/book`, `/:slug/manage/:token` |
| Provider | A booking page worth putting in a bio; deposits (flat or percent); automatic reminders; client directory with notes; income view and CSV exports; waitlist that fills cancellations | `/dashboard/*` |
| Porobook | An application fee on each card charge once it is switched on (`PLATFORM_FEE_BPS`, currently 0). No subscription billing exists yet | `apps/web/src/lib/connect.ts` |

### Where the money goes

```mermaid
flowchart LR
  Client["Client's card"] -->|"deposit, balance or tip"| Checkout["Stripe Checkout, created on the provider's connected account"]
  Checkout -->|"charge minus Stripe fees"| Provider["Provider's Stripe balance, then their bank"]
  Checkout -.->|"application fee, 0% today"| Platform["Porobook's Stripe balance"]
  Checkout -->|"webhook"| App["Porobook records Payment and AppointmentEvent"]
```

Porobook never holds a provider's money. These are Stripe Connect Standard accounts with direct charges: the charge belongs to the provider, and Porobook's only take is the application fee.

## 2. Technical topology

```mermaid
flowchart TB
  Browser["Client or provider browser"]

  subgraph Vercel["Vercel: apps/web, Next.js 15"]
    MW["middleware.ts: launch-mode gate, Clerk auth, onboarding gate"]
    Pages["Pages: landing, explore, /:slug booking, /dashboard, /onboarding"]
    API["API routes, 59 route files under /api"]
  end

  subgraph Railway["Railway: apps/worker, BullMQ"]
    Jobs["reminders, follow-ups, exports, draft cleanup, push receipts, notification retry"]
  end

  Neon[("Neon Postgres, Prisma, 29 models")]
  Upstash[("Upstash Redis, REST: availability cache and rate limits")]
  QRedis[("Queue Redis, TCP: BullMQ")]
  R2[("Cloudflare R2: portfolio, cover, avatar, exports")]

  Clerk["Clerk: sign-in, sessions"]
  Stripe["Stripe: Checkout, Connect, webhooks"]
  Resend["Resend: email"]
  Twilio["Twilio: SMS"]
  Sentry["Sentry: errors"]

  Browser --> MW --> Pages
  MW --> API
  MW -.-> Clerk
  Browser -->|"presigned PUT"| R2
  API --> Neon
  API --> Upstash
  API -->|"schedule jobs"| QRedis
  API --> Stripe
  Stripe -->|"webhooks: platform and connected accounts"| API
  API --> Resend
  API --> Twilio
  QRedis --> Jobs
  Jobs --> Neon
  Jobs --> Resend
  Jobs --> Twilio
  Jobs --> R2
  API -.-> Sentry
  Jobs -.-> Sentry
```

| Part | What it is | Notes |
|---|---|---|
| `apps/web` | Next.js 15.5, React 19. Pages and the whole API | Deployed on Vercel from `main`. Build config in `apps/web/vercel.json` |
| `apps/worker` | Node process running BullMQ workers | Cannot run on Vercel. `apps/worker/Dockerfile` + root `railway.json` |
| `apps/mobile` | Expo app | Stubbed, deferred, not part of beta |
| `packages/db` | Prisma schema, migrations, seed | Migrations are the source of truth. Two so far: baseline and beta invites |
| `packages/shared` | Zod validators, types, constants | Used by web and mobile |
| Two Redis | Upstash over REST for cache and rate limits; a TCP Redis for the job queue | Different env vars: `REDIS_URL` + `REDIS_TOKEN` versus `QUEUE_REDIS_URL` on web, `REDIS_URL` on the worker |

Services that are optional in code and what happens without them:

| Missing | Effect |
|---|---|
| Upstash Redis | No rate limiting (fails open), availability computed on every request |
| Queue Redis or worker | No reminders, follow-ups, export files or notification retries |
| Resend | Emails are logged to the console, not sent |
| Twilio | SMS logged, not sent |
| R2 | Uploads fail |
| Sentry DSN | No error reports |

## 3. A booking, end to end

```mermaid
sequenceDiagram
  participant C as Client browser
  participant W as Web API (Vercel)
  participant DB as Postgres
  participant S as Stripe
  participant Q as Queue Redis
  participant K as Worker (Railway)
  participant M as Resend / Twilio

  C->>W: GET /api/availability/:slug
  W->>DB: rules, time off, confirmed appointments
  W-->>C: open 15 minute slots (cached 5 min)
  C->>W: POST /api/appointments
  W->>DB: Appointment PENDING_PAYMENT + AppointmentEvent
  W->>S: Checkout session on the provider's account
  W-->>C: redirect to Stripe
  C->>S: pays the deposit
  S->>W: webhook checkout.session.completed
  W->>DB: Payment row, Appointment CONFIRMED, AppointmentEvent
  W->>M: confirmation to client, notification to provider
  W->>Q: schedule reminder jobs
  C->>W: confirmation page polls until CONFIRMED
  Q->>K: reminder due
  K->>M: reminder email / SMS
  K->>DB: NotificationLog
```

The webhook is what confirms a paid booking. It verifies the Stripe signature against both the platform and the Connect endpoint secrets, and skips events it has already processed. Bookings that skip Stripe (cash, or nothing due) are created as `CONFIRMED` directly.

## 4. Appointment states

```mermaid
stateDiagram-v2
  [*] --> PENDING_PAYMENT: card booking submitted
  [*] --> CONFIRMED: cash or nothing due
  PENDING_PAYMENT --> CONFIRMED: payment webhook or provider accepts
  PENDING_PAYMENT --> CANCELLED: cancelled, or unpaid after 1 hour (worker)
  CONFIRMED --> COMPLETED: provider marks complete
  CONFIRMED --> CANCELLED: provider or client cancels
  CONFIRMED --> NO_SHOW: provider marks no-show
  COMPLETED --> [*]
  CANCELLED --> [*]
  NO_SHOW --> [*]
```

Any other move through the API is rejected with a 409 (`VALID_TRANSITIONS` in `apps/web/src/app/api/appointments/[id]/route.ts`). API moves write an `AppointmentEvent`. Appointments and payments are never deleted. `DRAFT` exists in the schema; the booking route does not create drafts, and the worker cancels any older than 30 minutes.

An unpaid `PENDING_PAYMENT` booking holds its slot. The worker's cleanup job is what cancels it after an hour, so slots abandoned at checkout stay blocked while the worker is not running. It cancels each booking in its own transaction and writes a `cancel` `AppointmentEvent` with actor `system`.

## 5. Who can reach what

`NEXT_PUBLIC_LAUNCH_MODE` decides how much of the site is open. Production is on `invite`.

```mermaid
flowchart TD
  R["Request"] --> L{"LAUNCH_MODE"}
  L -->|"landing"| LA{"Landing, privacy, terms or health?"}
  LA -->|"yes"| OK["Serve"]
  LA -->|"no"| Home["Redirect to /"]
  L -->|"invite"| IO{"Landing set, /invite/, /api/beta/ or /api/webhooks/?"}
  IO -->|"yes"| OK
  IO -->|"no"| IC{"Valid signed invite cookie and confirmed?"}
  IC -->|"yes"| Auth
  IC -->|"no, signed in"| Check["/api/beta/check records or restores the redemption"]
  IC -->|"no, not invited"| Need["Redirect to /?invite=required"]
  IC -->|"invited, not signed in"| Auth
  L -->|"unset"| Auth{"Public route?"}
  Auth -->|"yes"| OK
  Auth -->|"no"| Clerk{"Signed in?"}
  Clerk -->|"no"| SignIn["Clerk sign-in"]
  Clerk -->|"yes, not onboarded, wants /dashboard"| Wizard["Redirect to /onboarding"]
  Clerk -->|"yes"| OK
```

Invite links are made with `pnpm beta:invite create --label "Name"` and look like `https://porobook.com/invite/<code>`. Each has a use limit and optional expiry (`BetaInvite`, `BetaRedemption`).

## 6. Rules the code depends on

1. Every query is scoped by `providerId`. No cross-provider reads.
2. Every status change writes an `AppointmentEvent`; every payment change writes a `Payment` and an event.
3. Money is integer cents.
4. Availability is stored as wall-clock time in the provider's timezone and converted with `apps/web/src/lib/timezone.ts`.
5. External clients (Stripe, Redis, S3, Resend, Twilio) are created lazily, never at module top level, so builds work without secrets.
6. Any change that affects availability calls the invalidation helpers in `apps/web/src/lib/cache.ts`.
7. API responses are `{ data }` or `{ error: { message } }`.

The full list is in the root `CLAUDE.md`.
