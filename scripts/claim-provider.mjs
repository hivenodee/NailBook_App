#!/usr/bin/env node
/**
 * Hands a pre-built provider page to the person it was built for.
 *
 *   pnpm provider:claim <slug> <email>
 *   pnpm provider:claim lala-land lala@example.com
 *
 * A page made by a seed script (see scripts/seed-lala-land.mjs) is owned by a
 * placeholder user with clerkId "pending:<slug>". Once the real person has
 * signed up on Porobook with <email>, this looks up their Clerk account and
 * makes them the owner, so the dashboard opens on the finished page.
 *
 * Order matters: she signs up first (with an invite link while the site is
 * invite-only) and stops at the onboarding wizard. Then run this. If she
 * finishes the wizard first she ends up with a second, empty page and this
 * script refuses to guess which one to keep.
 *
 * Uses DATABASE_URL and CLERK_SECRET_KEY from apps/web/.env.local. Clerk user
 * ids differ between the development and production Clerk instances, so the
 * claim has to be redone after the switch to the production instance.
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { PrismaClient } = require("../packages/db/node_modules/@prisma/client");
const prisma = new PrismaClient();

const [slug, email] = process.argv.slice(2);

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

async function findClerkUser(address) {
  const key = process.env.CLERK_SECRET_KEY;
  if (!key) throw new Error("CLERK_SECRET_KEY is not set.");
  const url = new URL("https://api.clerk.com/v1/users");
  url.searchParams.append("email_address", address);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`Clerk lookup failed: ${res.status}`);
  const users = await res.json();
  return Array.isArray(users) && users.length > 0 ? users[0] : null;
}

async function main() {
  if (!slug || !email) {
    return fail("Usage: pnpm provider:claim <slug> <email>");
  }

  const provider = await prisma.provider.findUnique({
    where: { slug },
    include: { user: true },
  });
  if (!provider) return fail(`No provider with slug "${slug}".`);
  if (!provider.user.clerkId.startsWith("pending:")) {
    return fail(`/${slug} is already owned by ${provider.user.email}. Nothing to do.`);
  }

  const clerkUser = await findClerkUser(email);
  if (!clerkUser) {
    return fail(`Nobody has signed up with ${email} yet. Have them sign up first, then run this again.`);
  }
  const verified = clerkUser.email_addresses?.some(
    (e) => e.email_address.toLowerCase() === email.toLowerCase() && e.verification?.status === "verified",
  );
  if (!verified) {
    return fail(`${email} has not been verified in Clerk yet. Ask them to finish verifying, then run this again.`);
  }

  // A row for the real person may exist already (created when they signed in).
  const real = await prisma.user.findFirst({
    where: { OR: [{ clerkId: clerkUser.id }, { email }] },
    include: { provider: true },
  });
  if (real?.provider) {
    return fail(
      `${email} already has a page of their own (/${real.provider.slug}). ` +
        `Decide which page to keep before claiming /${slug}.`,
    );
  }

  const placeholder = provider.user;
  await prisma.$transaction(async (tx) => {
    if (real) {
      // Move the page to their existing row, then drop the placeholder.
      await tx.provider.update({ where: { id: provider.id }, data: { userId: real.id } });
      await tx.user.update({
        where: { id: real.id },
        data: {
          role: "PROVIDER",
          firstName: real.firstName ?? placeholder.firstName,
          avatarUrl: real.avatarUrl ?? placeholder.avatarUrl,
        },
      });
      await tx.user.delete({ where: { id: placeholder.id } });
    } else {
      await tx.user.update({
        where: { id: placeholder.id },
        data: { clerkId: clerkUser.id, email },
      });
    }
  });

  console.log(`/${slug} now belongs to ${email}. They can sign in and open the dashboard.`);
}

main()
  .catch((e) => fail(e.message || String(e)))
  .finally(() => prisma.$disconnect());
