# Hand-off prompt for Claude Code on the Windows PC

Open a terminal in the Porobook clone on the PC, start `claude`, and paste everything in the box. It is written so the session needs nothing else from the Mac except the two secret files, which never go through git.

Before the first session, copy these two files from the Mac (`~/Documents/NailBook_App/nailbook/`) to the same paths in the PC clone, through a password manager or an encrypted note:

- `apps/web/.env.local`
- `apps/worker/.env`

```text
You are picking up Porobook on my Windows PC. Porobook is a booking and payments web app for
independent nail techs: one shareable link, clients book and pay a deposit in the browser with no
app. The GitHub repo is hivenodee/NailBook_App (it kept its old name). The local clone should be at
C:\Users\Justice\NailBook_App. It is live at https://porobook.com in invite-only mode.

Do these first, in order, and tell me what you find before changing anything:

1. Toolchain. System Node on this PC was 18, which is too old, and pnpm was not on PATH. A portable
   Node 22 with pnpm 9.15 was installed at %USERPROFILE%\.local\node22. In PowerShell, start with:
     $env:PATH = "$env:USERPROFILE\.local\node22;$env:PATH"
   then check `node -v` (needs 22) and `pnpm -v` (needs 9.15).

2. Sync, without losing anything. Run `git status` and `git log origin/main..HEAD`. If this clone has
   uncommitted or unpushed work, stop and show it to me; do not stash, reset or discard it. If it is
   clean, `git pull --rebase origin main`. Make sure the commit identity is my GitHub email
   (`git config user.email`), because Vercel's Hobby plan blocks deploys from any other author.

3. Read, in this order: docs/STATUS.md (where the project is and the close-out list), docs/topology.md
   (how it works), CLAUDE.md (the coding rules, they are binding), docs/dev-setup.md (running it
   locally). docs/STATUS.md wins over older docs; its last section lists which docs are stale.

4. Install and check: `pnpm install`, `pnpm db:generate`, `pnpm --filter web exec tsc --noEmit`,
   `pnpm --filter web test`. Report failures as they are; do not fix unrelated ones silently.

5. Check whether apps/web/.env.local and apps/worker/.env exist. If they do not, tell me; I copy them
   from the Mac by hand. Never print their contents, never commit them. Both point at the same Neon
   database production uses, so never run `prisma migrate reset`, `db push --force-reset` or any
   destructive command against it, and never use it as a shadow database.

Then work the close-out list in docs/STATUS.md:

- Section B (code) is yours. Take the items top to bottom, one commit each, type check and tests
  green before each push. Schema changes go through `prisma migrate dev` with the migration folder
  committed, never `db push`.
- Section A (Clerk production, Stripe live, Upstash, Railway worker, Resend, R2, Sentry, Twilio) is
  dashboard work only I can do. For each item, give me the exact clicks and the exact variable names
  to paste into Vercel or Railway, then verify the result from the outside (for example the health
  endpoint, a test email, a webhook delivery) once I say it is done. Do not ask me for secret values
  in chat.
- Section C is the end-to-end proof on porobook.com. Walk me through it and record the result.

Rules:

- `main` auto-deploys to production on every push. Type check before pushing. Anything that is not a
  small fix goes on a branch.
- No new features. V1 scope is docs/product-spec.md. The goal is the first 3 to 5 beta providers
  taking real deposits, then turning on revenue. The fee switch is PLATFORM_FEE_BPS in
  apps/web/src/lib/connect.ts and stays at 0 until I say otherwise.
- Do not rewrite working code. Do not touch apps/mobile.
- When a doc and the code disagree, the code is right; fix the doc in the same commit.

End every session by updating docs/STATUS.md: tick what is done, add what you found, change the
"Last verified" date and commit hash, and push. That file is how the Mac and the PC stay in step.
```

## Keeping the two machines in step

- Pull before starting, push before stopping, on both machines. `docs/STATUS.md` is the shared memory.
- Secrets live only in the two `.env` files and in Vercel and Railway. If a key changes, update it in all the places it is used and note the date (not the value) in `docs/STATUS.md`.
- Redis on Windows for the worker and queue: Memurai, or `redis-server` inside WSL. The web app runs without it; reminders do not.
- Stripe CLI for local webhooks: `stripe login`, then `stripe listen --forward-to localhost:3000/api/webhooks/stripe` and copy the `whsec_` value into `apps/web/.env.local`.
