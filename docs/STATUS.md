# Porobook status

**Last verified: 2026-12-09** against `main` @ `00708c2` (Section B code commits, from the Windows PC) and the live site.

This is the one page that says where the project is. Update it at the end of every working session. The older audits (`beta-readiness.md`, `v1-audit.md`, `audit-report.md`) are history; this page wins when they disagree.

- Repo: https://github.com/hivenodee/NailBook_App (the repo kept its old name)
- Live: https://porobook.com
- How it works: [`topology.md`](topology.md)
- Working from the Windows PC: [`HANDOFF-WINDOWS.md`](HANDOFF-WINDOWS.md)

## Where we are in one paragraph

The product is built. The web app (public booking, provider dashboard, onboarding wizard, Stripe Connect payouts, invite-only beta gate) is deployed and auto-deploys from `main`. What stands between today and a real provider taking a real deposit is almost all account and infrastructure work, not features: the live site still runs on Clerk's development instance and Stripe test mode, and several production services were unfinished at the last recorded check. The short code list (Section B) was worked on 2026-12-09; two items remain, B3 and the B6 merge.

## Open branch: `ui/modern-refresh` (not on `main`, not live)

Started 2026-12-09 on the Windows PC at the owner's request: a visual refresh to black, white and orange.

- **What changed:** palette, display font (Plus Jakarta Sans), radii and shadows in the design tokens, so every page picked it up. The landing page was rebuilt (black hero stage, bento value tiles, staggered provider cards, zig-zag steps). The dashboard sidebar is a floating black panel on a grey canvas. Provider pages without a cover photo get a black banner. No routes, copy, data or booking logic changed.
- **Checked:** web type check and 94 tests pass. Landing, explore, provider page, booking step 1 and four dashboard pages looked right in a desktop browser. **Not checked:** phone widths, onboarding, emails (they have their own colors).
- **To ship:** look at the Vercel preview for the branch, then merge to `main`.
- `CLAUDE.md` UI rules 21, 23, 24 and the note at the top of `docs/ui-guidelines.md` describe the new look; the rest of `ui-guidelines.md` sections 1 and 4 is stale.

Second round on the same branch, 2026-12-10: a real provider's page and the layout that came out of it.

- **Lala Land (`/lala-land`).** The owner's partner runs a hair business on Acuity. Her page was rebuilt on Porobook from her public booking page: bio, 17 services in 6 categories, 68 add-ons, 4 intake questions per service, $30 flat deposit, policies, prep notes, terms, 8 work photos. **It exists only in the local database on the PC.** Production needs the migration below, then `pnpm seed:lala`.
- **Schema (migration `20261210182941_provider_page_content`, additive, NOT applied to production):** `Provider.pageTheme`, `contactPhone`, `announcement`, `policies`, `prepNotes`, `terms`, and `Service.category`. The Vercel build does not run migrations, so **this branch must not be merged until `pnpm db:migrate:deploy` has run against production**, or every provider page will error.
- **Provider page layout**, modelled on hers and used by every provider: cover, "Meet your stylist", booking policy cards with icons, services grouped by category behind block buttons, portfolio, "Before your appointment" cards, terms, contact panel. Sections with no content hide; policies fall back to the cancellation window, grace period and payment methods.
- **Page themes.** `classic` (black, white, orange) and `blush` (hers). See `CLAUDE.md` rule 25. The theme covers every public page under the provider's slug, including booking.
- **Buttons** app-wide are now rounded rectangles with wide uppercase labels.
- **Booking:** when a provider has terms, the client must tick an agreement on the review step (checked in the browser only, not by the API).
- **Dashboard:** Profile has a "Your page" card (theme, banner line, phone, policy and prep cards, terms). Services have a Category field.
- **Claiming:** her page is owned by a placeholder user. After she signs up, `pnpm provider:claim lala-land <her email>` makes her the owner. Redo it after the Clerk production switch (A1), because Clerk ids change.
- **Kept out of git on purpose:** `apps/web/public/providers/` (her photos) and `scripts/seed-lala-land.mjs` (her content). The GitHub repo is public. They are on the PC only until the owner decides where they live; production photos should go to R2.
- **Gaps against her Acuity setup:** no ID photo upload at booking; one deposit per service (her $50 combination and $100 to $250 custom-order deposits are only in the terms text); the review step says "cancel ahead for a full refund" while her deposits are non-refundable; her $40 no-show and $20 late fees are text only; opening hours are a placeholder (Mon to Sat 10:00 to 19:00); her page banner about 2026 opening dates was left off as out of date.
- **Checked:** type check (web, worker, shared) and 94 web tests pass. In a desktop browser against the local database: her page top to bottom, category filter, booking steps 1 to 4 up to the pay button, the classic theme on `/injusstice-nails`, the landing page, and the dashboard "Your page" card. **Not checked:** phone widths, saving from the new dashboard card, the claim script against a real sign-up, a production build.

## Local development on the Windows PC

- `powershell -ExecutionPolicy Bypass -File scripts\dev-windows.ps1` starts Redis and Postgres (in WSL Ubuntu), the web app with hot reload, and the worker. Add `-Fast` to serve a production build (much quicker pages, no hot reload).
- **Database: local by default since 2026-12-10.** WSL runs Postgres 17 on port 5433 (database `porobook_dev`, user and password `porobook`), filled with a copy of production taken that day. The script points the app at it, so local work no longer touches porobook.com. `-ProdDb` uses the Neon database from the env file instead. Port 5432 on the PC belongs to an unrelated Windows Postgres 16. New migrations are made with `prisma migrate dev` against the local database.
- The old Upstash dev database in the env files no longer resolves and made every API call wait about 8 seconds. `REDIS_URL` and `REDIS_TOKEN` are commented out in `apps/web/.env.local` on the PC. **The Mac's copy still has them**: comment them out there too.
- Card bookings do not confirm locally because the Stripe CLI is not installed to forward webhooks.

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

Second pass the same day, from the Windows PC:

| Check | Result |
|---|---|
| PC clone | Clean, fast-forwarded to `main`, env files copied in, commit email set for this repo |
| Type check (web, worker, shared) and web tests | Green at `00708c2`, 94 of 94 tests |
| Production deploy of `00708c2` | Live. `/` 200 |
| `https://porobook.com/api/health` | 200, `status: degraded`, database `ok`, cache `not_configured`, queue `not_configured` |
| Local Redis on the PC | None (no Memurai, no `redis-server` in WSL Ubuntu). The worker and the reminder queue cannot run locally until one is installed |
| GitHub Actions | Not seen. `gh` is not installed on the PC |

The health result proves A3 and A4 from the outside: production has no `REDIS_URL`/`REDIS_TOKEN` and no `QUEUE_REDIS_URL`, so there is no rate limiting and no reminder is being scheduled.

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
| D4 health endpoint | Reports database, cache Redis and queue Redis. Only a database failure returns 503 |
| B1 rate limiting off without Redis | **Still true by design.** It fails open. Production must have Upstash set |
| C2 duplicate tip race | **Open.** `Payment` has an index on `(appointmentId, type)` but no unique constraint |
| C6 dependency vulnerabilities | Re-run 2026-12-09, see B6 |
| D5 worker type check in CI | Fixed 2026-12-09 |

## Close-out list for beta

Ordered. Section A is yours to do in dashboards (a coding session cannot do it). Section B is code. Section C is the proof that it works.

### A. Accounts and infrastructure (blocking)

- [ ] **A1. Clerk production instance.** The live site serves a `pk_test_` key. Create the production instance for porobook.com, add its CNAME records in Vercel DNS, put the live keys in Vercel, and add the session token template `{"publicMetadata": "{{user.public_metadata}}"}` (the onboarding gate in `middleware.ts` reads it). Dev-instance users do not carry over.
- [ ] **A2. Stripe live.** The Stripe account was not activated as of 2026-09-25. It needs a business entity, EIN, bank account and identity check. If an umbrella LLC already exists, that part is done and only the EIN, bank link and a DBA for "PoroBook" remain. Then: complete the Connect platform profile, create two webhook endpoints at `https://porobook.com/api/webhooks/stripe` (one for the platform, one with "Listen to events on Connected accounts"), and set `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET` in Vercel. Events: `checkout.session.completed`, `checkout.session.expired`, `charge.refunded`, `account.updated`.
- [ ] **A3. Upstash Redis for production** (confirmed missing 2026-12-09: health reports cache `not_configured`). Done when health shows `cache: ok`. Set `REDIS_URL` and `REDIS_TOKEN` in Vercel. Without it there is no rate limiting and no availability cache.
- [ ] **A4. Worker on Railway** (queue Redis confirmed missing in Vercel 2026-12-09: health reports queue `not_configured`; the worker itself is still unverified). Health shows `queue: ok` once `QUEUE_REDIS_URL` is set. `railway login`, `railway up`, add a Railway Redis, set the worker's env from `apps/worker/.env.example`, and set `QUEUE_REDIS_URL` in Vercel to the same Redis. Without the worker no reminder, follow-up, export or retry runs, and a slot abandoned at checkout stays blocked: the worker's cleanup job is what cancels unpaid `PENDING_PAYMENT` bookings after an hour.
- [ ] **A5. Resend domain** (unverified). Verify porobook.com in the Resend dashboard, set `EMAIL_FROM=bookings@porobook.com` in Vercel and Railway. Without it booking emails are only logged.
- [ ] **A6. R2 CORS** (unverified). Add `https://porobook.com` to the bucket's allowed origins, or portfolio, cover and avatar uploads fail in production.
- [ ] **A7. Sentry DSN** (unverified). `NEXT_PUBLIC_SENTRY_DSN` in Vercel, `SENTRY_DSN` in Railway.
- [ ] **A8. Twilio** (optional for beta). Stored credentials returned 401 in September. Beta can launch on email only; say so to providers.
- [ ] **A9. Name protection.** Social handles and the trademark filing from playbook Phase 0, if not done.

### B. Code (short, none of it is a new feature)

- [x] **B1.** `scripts/pre-launch-check.sh` now checks `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` and the banner says Porobook (`1730abc`). `docs/deployment-guide.md` had the same wrong name and is fixed.
- [x] **B2.** `/api/health` reports `cache` and `queue` as `ok`, `not_configured` or `error`, and a production boot without Redis logs an error and sends it to Sentry (`90aaa10`). The Sentry half only shows once A7 is done.
- [ ] **B3.** Unique constraint that prevents two TIP payments for one appointment (migration). **Not started, needs an owner decision.** It has to be a partial unique index (one `TIP` per appointment while `PENDING` or `COMPLETED`), which Prisma's schema cannot express, so the migration is hand-written SQL. It also needs a shadow database that is not production (none exists on the PC), a check that production has no duplicate tips already, and someone to run `prisma migrate deploy` against production: the Vercel build does not run migrations.
- [x] **B4.** CI type checks the worker (`a2b4f68`).
- [x] **B5.** Worker jobs use `apps/worker/src/db.ts`, a Prisma client that retries a query twice after a dropped connection (`791212a`). Type checked only; not yet run against a real Neon idle disconnect, so watch the Railway logs for `[db] Connection dropped, retrying` after A4.
- [x] **B5a.** The cleanup job cancels each stale booking in its own transaction and writes a `cancel` event with actor `system` (`0d17789`). Type checked only; first real run is after A4.
- [ ] **B6.** `pnpm audit --prod` on 2026-12-09: 382 advisories (12 critical, 187 high), over half of them in `apps/mobile`. Branch `deps/security-patch` (`5fba339`) moves web to next 15.5.29, `@clerk/nextjs` 6.39.11, `@sentry/nextjs` 10.78.0, AWS SDK 3.1188 and isomorphic-dompurify 3.19, all inside the existing version ranges; type check, tests and a production build pass on it. **Not merged**: it changes the framework and the auth library on the live site, so look at the Vercel preview first. Still open after the merge: transitive axios (through `postmark`, which the code no longer uses), undici (through `expo-server-sdk`), and everything in `apps/mobile`.
- [x] **B7.** The two framer-motion type errors are fixed (`e2a0ef8`); they only appear in a full monorepo install, which is what CI does, so CI was probably red before. Type check is green locally. The Actions result itself has not been seen.
- [x] **B8.** The Notifications item is out of the dashboard nav (`00708c2`). The page still exists at its URL.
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
