import { NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { Prisma } from "@nailbook/db";
import { prisma } from "@/lib/db";
import { success, error } from "@/lib/api-utils";
import { invalidateAllAvailability } from "@/lib/cache";
import { sanitizeText } from "@/lib/sanitize";
import { PAGE_THEMES } from "@/lib/page-themes";
import {
  parsePageNotes,
  MAX_NOTE_BODY,
  MAX_NOTE_TITLE,
  type PageNote,
} from "@/lib/page-content";

const MAX_ANNOUNCEMENT = 140;
const MAX_PHONE = 30;
const MAX_TERMS = 8000;

/** Cleans a [{ title, body }] list from the client; null when it ends up empty. */
function cleanNotes(value: unknown): PageNote[] | null {
  const notes = parsePageNotes(value).map((n) => ({
    title: sanitizeText(n.title).slice(0, MAX_NOTE_TITLE),
    body: sanitizeText(n.body).slice(0, MAX_NOTE_BODY),
  }));
  const kept = notes.filter((n) => n.title && n.body);
  return kept.length > 0 ? kept : null;
}

/** Cleans optional free text; null when empty. */
function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  return sanitizeText(value).slice(0, max) || null;
}

export const dynamic = "force-dynamic";

async function getProviderForUser(clerkId: string) {
  const user = await prisma.user.findUnique({
    where: { clerkId },
    include: { provider: true },
  });
  return user ? { provider: user.provider, avatarUrl: user.avatarUrl } : null;
}

// GET /api/providers/me — current user's provider profile
export async function GET() {
  const { userId } = await auth();
  if (!userId) return error("Unauthorized", 401);

  const result = await getProviderForUser(userId);
  if (!result?.provider) return error("Not a provider", 403);

  return success({ ...result.provider, avatarUrl: result.avatarUrl });
}

// PATCH /api/providers/me — update current user's provider profile + settings
export async function PATCH(request: NextRequest) {
  const { userId } = await auth();
  if (!userId) return error("Unauthorized", 401);

  const result = await getProviderForUser(userId);
  if (!result?.provider) return error("Not a provider", 403);

  const body = await request.json();

  // Pick only allowed fields to prevent overwriting sensitive data
  const profileFields = [
    "businessName", "bio", "locationAddress",
    "locationLat", "locationLng",
    "instagramUrl", "tiktokUrl",
    "category", "coverImageUrl",
  ] as const;
  const settingsFields = [
    "acceptsCard", "acceptsApplePay", "acceptsGooglePay",
    "acceptsCashAppPay", "acceptsCash",
    "cancellationHours", "arrivalGraceMinutes",
    "booksOpen", "booksOpenAt", "bookingWindowDays",
    "bufferMinutes",
  ] as const;

  const data: Record<string, unknown> = {};
  for (const key of profileFields) {
    if (key in body) data[key] = body[key];
  }
  for (const key of settingsFields) {
    if (key in body) data[key] = body[key];
  }

  // Sanitize free-text inputs to prevent XSS
  if (typeof data.businessName === "string") data.businessName = sanitizeText(data.businessName);
  if (typeof data.bio === "string") data.bio = sanitizeText(data.bio);
  if (typeof data.locationAddress === "string") data.locationAddress = sanitizeText(data.locationAddress);

  // Public page content (theme, banner line, policy and prep cards, terms).
  if ("pageTheme" in body) {
    if (typeof body.pageTheme !== "string" || !(body.pageTheme in PAGE_THEMES)) {
      return error("Unknown page theme");
    }
    data.pageTheme = body.pageTheme;
  }
  if ("contactPhone" in body) data.contactPhone = cleanText(body.contactPhone, MAX_PHONE);
  if ("announcement" in body) data.announcement = cleanText(body.announcement, MAX_ANNOUNCEMENT);
  if ("terms" in body) data.terms = cleanText(body.terms, MAX_TERMS);
  // Prisma needs its own null marker to clear a Json column.
  if ("policies" in body) data.policies = cleanNotes(body.policies) ?? Prisma.DbNull;
  if ("prepNotes" in body) data.prepNotes = cleanNotes(body.prepNotes) ?? Prisma.DbNull;

  if (Object.keys(data).length === 0) {
    return error("No valid fields provided");
  }

  // Convert booksOpenAt string to Date for Prisma
  if ("booksOpenAt" in data) {
    data.booksOpenAt = data.booksOpenAt ? new Date(data.booksOpenAt as string) : null;
  }

  try {
    const updated = await prisma.provider.update({
      where: { id: result.provider.id },
      data,
    });

    // Invalidate availability cache when booking-related settings change
    const bookingFields = ["booksOpen", "booksOpenAt", "bookingWindowDays", "bufferMinutes"];
    if (bookingFields.some((f) => f in data)) {
      await invalidateAllAvailability(result.provider.id);
    }

    return success(updated);
  } catch (e) {
    console.error("[providers/me] Update failed:", e);
    return error("Failed to update profile", 500);
  }
}
