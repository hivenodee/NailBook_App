/**
 * Helpers for the free-form content a provider puts on their public page:
 * policy cards, "before your appointment" cards, durations.
 */

export type PageNote = { title: string; body: string };

export const MAX_PAGE_NOTES = 8;
export const MAX_NOTE_TITLE = 40;
export const MAX_NOTE_BODY = 600;

/** Reads a Json column that should hold [{ title, body }]. Never throws. */
export function parsePageNotes(value: unknown): PageNote[] {
  if (!Array.isArray(value)) return [];
  const notes: PageNote[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const { title, body } = item as Record<string, unknown>;
    if (typeof title !== "string" || typeof body !== "string") continue;
    if (!title.trim() || !body.trim()) continue;
    notes.push({ title: title.trim(), body: body.trim() });
  }
  return notes.slice(0, MAX_PAGE_NOTES);
}

/** 165 -> "2 hours 45 minutes". */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h} hour${h === 1 ? "" : "s"}`);
  if (m > 0) parts.push(`${m} minute${m === 1 ? "" : "s"}`);
  return parts.length > 0 ? parts.join(" ") : "0 minutes";
}

/** "https://instagram.com/_.ouhlala/" -> "@_.ouhlala". */
export function socialHandle(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const seg = new URL(url).pathname.split("/").filter(Boolean)[0];
    return seg ? `@${seg.replace(/^@/, "")}` : null;
  } catch {
    return null;
  }
}
