# Porobook status

**Last verified: 2026-12-09** against `main` @ `bbf796b` (last code commit 2026-10-07) and the live site.

This is the one page that says where the project is. Update it at the end of every working session. The older audits (`beta-readiness.md`, `v1-audit.md`, `audit-report.md`) are history; this page wins when they disagree.

- Repo: https://github.com/hivenodee/NailBook_App (the repo kept its old name)
- Live: https://porobook.com
- How it works: [`topology.md`](topology.md)
- Working from the Windows PC: [`HANDOFF-WINDOWS.md`](HANDOFF-WINDOWS.md)

## Where we are in one paragraph

The product is built. The web app (public booking, provider dashboard, onboarding wizard, Stripe Connect payouts, invite-only beta gate) is deployed and auto-deploys from `main`. What stands between today and a real provider taking a real deposit is almost all account and infrastructure work, not features: the live site still runs on Clerk's development instance and Stripe test mode, and several production services were unfinished at the last recorded check. Nobody has touched the code since 2026-10-07.

## What was checked on 2026-12-09

| Check | Result |
|---|---|
| `main` on GitHub equals the Mac working copy | Yes, both at `bbf796b`, clean tree |
| Vercel production deployment | READY, built from `bbf796b`, GitHub auto-deploy working |
| `https://porobook.com/` | 200 |
| `https://porobook.com/api/health` | 200, database `ok` |
| `/explore`, `/dashboard`, a provider page | Redirect to `/?invite=required`, so the site is in **invite-only mode** |
| `/privacy`, `/terms` | 200 |
| Clerk key served by the live site | `pk_test_...`, so production is still on the **Clerk development instance** |

Not checked (no access from this session): the Vercel environment variable list, the Railway worker, Upstash, Resend, Twilio, R2 and Sentry dashboards, GitHub Actions results, and anything on the Windows PC. Items below that depend on those are marked **unverified** and carry the last known state from the 2026-09-25 playbook note.

## The February audit, re-checked against the code

Every P0 from `beta-readiness.md` (2026-02-22) that was a code problem is fixed.

| Audit item | State in code today |
|---|---|
| B2 status transition validation | Fixed. `VALID_TRANSITIONS` guard in `api/appointments/[id]/route.ts` returns 409 |
| B3 Sentry | Wired in web (`sentry.*.config.ts`, `instrumentation.ts`, error boundaries) and worker. Needs a DSN in production (unverified) |
| B4 privacy and terms | Pages exist and are live. Template text, no attorney review (by decision) |
| B5 tip checkout rate limit | Fixed. `strictRateLimit` on the route |
| B6 doc drift (Postmark) | Fixed in `architecture.md` |
| C1 recurring cancel not atomic | Fixed |
| C3 cache invalidation on profile change | Fixed |
| C4 undocumented env vars | Fixed in both `.env` examples |
| C5 avatar size limit | Fixed, 5 MB |
| D4 health endpoint | Exists, checks the database only |
| B1 rate limiting off without Redis | **Still true by design.** It fails open. Production must have Upstash set |
| C2 duplicate tip race | **Open.** `Payment` has an index on `(appointmentId, type)` but no unique constraint |
| C6 dependency vulnerabilities | **Not re-run** |
| D5 worker type check in CI | **Open.** CI checks `web` and `shared` only |

## Close-out list for beta

Ordered. Section A is yours to do in dashboards (a coding session cannot do it). Section B is code. Section C is the proof that it works.

### A. Accounts and infrastructure (blocking)

- [ ] **A1. Clerk production instance.** The live site serves a `pk_test_` key. Create the production instance for porobook.com, add its CNAME records in Vercel DNS, put the live keys in Vercel, and add the session token template `{"publicMetadata": "{{user.public_metadata}}"}` (the onboarding gate in `middleware.ts` reads it). Dev-instance users do not carry over.
- [ ] **A2. Stripe live.** The Stripe account was not activated as of 2026-09-25. It needs a business entity, EIN, bank account and identity check. If an umbrella LLC already exists, that part is done and only the EIN, bank link and a DBA for "PoroBook" remain. Then: complete the Connect platform profile, create two webhook endpoints at `https://porobook.com/api/webhooks/stripe` (one for the platform, one with "Listen to events on Connected accounts"), and set `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET` in Vercel. Events: `checkout.session.completed`, `checkout.session.expired`, `charge.refunded`, `account.updated`.
- [ ] **A3. Upstash Redis for production** (unverified; the old dev database stopped resolving). Set `REDIS_URL` and `REDIS_TOKEN` in Vercel. Without it there is no rate limiting and no availability cache.
- [ ] **A4. Worker on Railway** (unverified; prepared but not deployed as of 2026-09-25). `railway login`, `railway up`, add a Railway Redis, set the worker's env from `apps/worker/.env.example`, and set `QUEUE_REDIS_URL` in Vercel to the same Redis. Without the worker no reminder, follow-up, export or retry runs, and a slot abandoned at checkout stays blocked: the worker's cleanup job is what cancels unpaid `PENDING_PAYMENT` bookings after an hour.
- [ ] **A5. Resend domain** (unverified). Verify porobook.com in the Resend dashboard, set `EMAIL_FROM=bookings@porobook.com` in Vercel and Railway. Without it booking emails are only logged.
- [ ] **A6. R2 CORS** (unverified). Add `https://porobook.com` to the bucket's allowed origins, or portfolio, cover and avatar uploads fail in production.
- [ ] **A7. Sentry DSN** (unverified). `NEXT_PUBLIC_SENTRY_DSN` in Vercel, `SENTRY_DSN` in Railway.
- [ ] **A8. Twilio** (optional for beta). Stored credentials returned 401 in September. Beta can launch on email only; say so to providers.
- [ ] **A9. Name protection.** Social handles and the trademark filing from playbook Phase 0, if not done.

### B. Code (short, none of it is a new feature)

- [ ] **B1.** `scripts/pre-launch-check.sh` checks `NEXT_PUBLIC_STRIPE_PUBLIC_KEY`; the app uses `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`. The Stripe check fails on a correct setup. Fix the name, and rename the banner from NailBook.
- [ ] **B2.** Make missing Redis loud in production: `/api/health` should report cache and queue state, and a production boot without `REDIS_URL` should log an error to Sentry instead of silently running with no rate limit.
- [ ] **B3.** Unique constraint that prevents two TIP payments for one appointment (migration).
- [ ] **B4.** Add `pnpm --filter worker exec tsc --noEmit` to CI.
- [ ] **B5.** Worker reconnect on Neon idle disconnect ("Server has closed the connection"); retry wrapper around Prisma calls in the jobs.
- [ ] **B5a.** `apps/worker/src/jobs/cleanup.ts` cancels stale bookings with a bulk update and writes no `AppointmentEvent`, which breaks the event-log rule. Write the event per appointment.
- [ ] **B6.** Run `pnpm audit`, patch what has a fix.
- [ ] **B7.** Confirm CI is green on `main` (two framer-motion type errors in `PageTransition.tsx` and `EmptyState.tsx` were seen locally in September).
- [ ] **B8.** Hide `/dashboard/notifications` from the nav for beta if it is still linked (recorded decision).
- [ ] **B9.** A way to set `isVerified` without Prisma Studio open on a call is nice to have, not required for five providers.

### C. Proof before the first invite goes out

- [ ] **C1.** On porobook.com, with live keys: create an invite (`pnpm beta:invite create --label "..."`), sign up through it as a new provider, finish the wizard, connect Stripe, publish a service.
- [ ] **C2.** From a phone, not signed in: book that service, pay a real deposit, get the confirmation email from `bookings@porobook.com`.
- [ ] **C3.** Reschedule and cancel from the email's manage link. Confirm the refund lands.
- [ ] **C4.** Complete an appointment, pay the balance, leave a tip, leave feedback.
- [ ] **C5.** Confirm a 24 h reminder is queued and sent by the Railway worker (`NotificationLog`).
- [ ] **C6.** Trigger a test error and see it in Sentry.
- [ ] **C7.** The deposit shows up in the provider's own Stripe balance.

### D. First cohort

- [ ] **D1.** Pick 3 to 5 providers (playbook Phase G criteria), one invite link each, a 30 minute onboarding call each.
- [ ] **D2.** A bug and request board, a Friday check-in, and a stated response time.

## Making money

The code already has the switch. Card payments are Stripe Connect direct charges on the provider's own Stripe account, and `PLATFORM_FEE_BPS` in `apps/web/src/lib/connect.ts` sets Porobook's cut as an application fee on each charge. It is `0` today. Setting it to `200` takes 2 % of every deposit, balance and tip with no other code change. A monthly subscription (the other option on record, about $29 a month) is **not built** and would need Stripe Billing.

Two things on record pull against charging now: the decision "free for the first 6 months of beta", and the pitch to beta providers that says the same. That is an owner decision, and it should be made before the first invite because it changes what providers are told. Either way, no revenue is possible until A2 (Stripe live) is done.

## Docs that are out of date

| Doc | Problem |
|---|---|
| `docs/beta-readiness.md` | February audit. Most items fixed; see the table above |
| `docs/launch-playbook.md` | Body still shows C1, C3, C4 and Phase D items unticked that are done. Its status block now points here |
| `docs/claude-project/06-decisions-and-open-questions.md` | Says Stripe Connect is deferred and typography is settled as written; Connect Standard shipped 2026-07 |
| `FEATURES.md`, `CLAUDE.md` design rules, `docs/ui-guidelines.md` | Describe the older sage "Warm Earth" palette and Inter. The code is on Cream / Rust / Ink with Playfair Display and DM Sans (`apps/web/src/lib/design-tokens.ts`). Check a rule against the code before following it |
| `docs/deployment-guide.md`, `docs/deployment-checklist.md` | Written in February, say Fly.io or Render for the worker. The worker is set up for Railway (`railway.json`, `apps/worker/Dockerfile`) |
| `apps/mobile` | Stubbed and deferred. Not part of beta |
