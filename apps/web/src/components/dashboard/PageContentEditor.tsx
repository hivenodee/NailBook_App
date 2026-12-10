"use client";

import React, { useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { SectionRule } from "@/components/ui/SectionRule";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import { PAGE_THEMES } from "@/lib/page-themes";
import {
  parsePageNotes,
  MAX_NOTE_BODY,
  MAX_NOTE_TITLE,
  MAX_PAGE_NOTES,
  type PageNote,
} from "@/lib/page-content";

const TEXTAREA_CLASS =
  "w-full rounded-input border border-ink-200 bg-cream-50 px-4 py-3 font-sans text-sm text-ink-900 placeholder:text-ink-300 transition-colors focus:border-rust-500 focus:outline-none focus:ring-2 focus:ring-rust-500/20";

/**
 * Everything on the public page that is not the basic profile: theme, banner
 * line, phone, policy cards, "before your appointment" cards and terms.
 * Loads and saves on its own so it does not touch the profile form's state.
 */
export function PageContentEditor(): React.JSX.Element {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pageTheme, setPageTheme] = useState("classic");
  const [announcement, setAnnouncement] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [policies, setPolicies] = useState<PageNote[]>([]);
  const [prepNotes, setPrepNotes] = useState<PageNote[]>([]);
  const [terms, setTerms] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/providers/me");
        const json = await res.json();
        if (cancelled || !res.ok) return;
        const p = json.data;
        setPageTheme(p.pageTheme || "classic");
        setAnnouncement(p.announcement || "");
        setContactPhone(p.contactPhone || "");
        setPolicies(parsePageNotes(p.policies));
        setPrepNotes(parsePageNotes(p.prepNotes));
        setTerms(p.terms || "");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSave(): Promise<void> {
    setSaving(true);
    setSaved(false);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/providers/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pageTheme,
          announcement,
          contactPhone,
          policies,
          prepNotes,
          terms,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error?.message || "Couldn't save your page. Try again.");
        return;
      }
      setPolicies(parsePageNotes(json.data.policies));
      setPrepNotes(parsePageNotes(json.data.prepNotes));
      setSaved(true);
    } catch {
      setErrorMsg("Couldn't save your page. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-8">
      <div className="space-y-3">
        <SectionRule label="Your page" />
        <p className="max-w-md font-sans text-sm leading-relaxed text-ink-500">
          The look of your booking page and what clients read before they book.
        </p>
      </div>

      {loading ? (
        <div className="skeleton-shimmer h-64 rounded-card" />
      ) : (
        <Card padding="lg" className="space-y-8">
          {/* Theme */}
          <fieldset className="space-y-3">
            <legend className="font-sans text-sm font-medium text-ink-700">Theme</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.values(PAGE_THEMES).map((theme) => {
                const selected = pageTheme === theme.key;
                return (
                  <button
                    key={theme.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPageTheme(theme.key)}
                    className={cn(
                      "flex items-center gap-4 rounded-input border p-4 text-left transition-all duration-200",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50",
                      selected ? "border-ink-900 bg-cream-100" : "border-ink-200 hover:border-ink-300",
                    )}
                  >
                    <span className="flex shrink-0 overflow-hidden rounded-md border border-ink-200" aria-hidden="true">
                      {theme.swatches.map((hex) => (
                        <span key={hex} className="h-10 w-5" style={{ backgroundColor: hex }} />
                      ))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-sans text-sm font-semibold text-ink-900">
                        {theme.label}
                      </span>
                      <span className="block font-sans text-xs text-ink-500">
                        {theme.description}
                      </span>
                    </span>
                    {selected && <Check size={16} className="shrink-0 text-ink-900" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-5 sm:grid-cols-2">
            <Input
              label="Banner line"
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              maxLength={140}
              placeholder="e.g. January books are open"
              helper="Optional. Shows under your cover photo."
            />
            <Input
              label="Phone on your page"
              type="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              maxLength={30}
              placeholder="(555) 555-0100"
              helper="Optional. Clients can tap to call."
            />
          </div>

          <NotesEditor
            label="Booking policies"
            helper="Short cards with an icon. Leave empty to show your cancellation window, grace period and payment methods instead."
            addLabel="Add policy"
            titlePlaceholder="e.g. Cancellations"
            notes={policies}
            onChange={setPolicies}
          />

          <NotesEditor
            label="Before your appointment"
            helper="What clients should do or bring. Leave empty to hide this part of your page."
            addLabel="Add note"
            titlePlaceholder="e.g. Wash"
            notes={prepNotes}
            onChange={setPrepNotes}
          />

          <div className="space-y-1.5">
            <label htmlFor="page-terms" className="block font-sans text-sm font-medium text-ink-700">
              Terms and conditions
            </label>
            <textarea
              id="page-terms"
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              rows={8}
              maxLength={8000}
              placeholder="Optional. Clients must agree to these before they confirm a booking."
              className={TEXTAREA_CLASS}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Button type="button" variant="primary" size="md" onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : "Save page"}
            </Button>
            {saved && (
              <span className="font-sans text-sm text-success" role="status">
                Saved
              </span>
            )}
            {errorMsg && (
              <span className="font-sans text-sm text-error" role="alert">
                {errorMsg}
              </span>
            )}
          </div>
        </Card>
      )}
    </section>
  );
}

function NotesEditor({
  label,
  helper,
  addLabel,
  titlePlaceholder,
  notes,
  onChange,
}: {
  label: string;
  helper: string;
  addLabel: string;
  titlePlaceholder: string;
  notes: PageNote[];
  onChange: (notes: PageNote[]) => void;
}): React.JSX.Element {
  function update(index: number, patch: Partial<PageNote>): void {
    onChange(notes.map((n, i) => (i === index ? { ...n, ...patch } : n)));
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="font-sans text-sm font-medium text-ink-700">{label}</p>
        <p className="mt-0.5 font-sans text-xs text-ink-500">{helper}</p>
      </div>
      {notes.map((note, i) => (
        <div key={i} className="space-y-2 rounded-input border border-ink-200 p-4">
          <div className="flex items-center gap-2">
            <input
              value={note.title}
              onChange={(e) => update(i, { title: e.target.value })}
              maxLength={MAX_NOTE_TITLE}
              placeholder={titlePlaceholder}
              aria-label={`${label} title ${i + 1}`}
              className="h-10 min-w-0 flex-1 rounded-input border border-ink-200 bg-cream-50 px-3 font-sans text-sm font-semibold text-ink-900 placeholder:font-normal placeholder:text-ink-300 focus:border-rust-500 focus:outline-none focus:ring-2 focus:ring-rust-500/20"
            />
            <button
              type="button"
              onClick={() => onChange(notes.filter((_, j) => j !== i))}
              aria-label={`Remove ${note.title || "card"}`}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-pill text-ink-500 transition-colors hover:bg-cream-100 hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500"
            >
              <Trash2 size={16} strokeWidth={1.75} />
            </button>
          </div>
          <textarea
            value={note.body}
            onChange={(e) => update(i, { body: e.target.value })}
            rows={3}
            maxLength={MAX_NOTE_BODY}
            placeholder="Wrap words in **two stars** to make them bold."
            aria-label={`${label} text ${i + 1}`}
            className={TEXTAREA_CLASS}
          />
        </div>
      ))}
      {notes.length < MAX_PAGE_NOTES && (
        <button
          type="button"
          onClick={() => onChange([...notes, { title: "", body: "" }])}
          className="inline-flex h-10 items-center gap-2 rounded-input border border-dashed border-ink-300 px-4 font-sans text-sm text-ink-700 transition-colors hover:border-ink-900 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500"
        >
          <Plus size={14} strokeWidth={2} />
          {addLabel}
        </button>
      )}
    </div>
  );
}
