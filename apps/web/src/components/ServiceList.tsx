"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/page-content";

type AddOn = {
  id: string;
  name: string;
  priceInCents: number;
  durationMinutes: number;
};

type Service = {
  id: string;
  name: string;
  description: string | null;
  category?: string | null;
  priceInCents: number;
  durationMinutes: number;
  depositType: string;
  depositValue: number;
  addOns: AddOn[];
};

type ServiceListProps = {
  services: Service[];
  slug: string;
  booksOpen?: boolean;
};

const ALL = "__all__";
const UNGROUPED = "More services";

function formatPrice(cents: number): string {
  const dollars = cents / 100;
  return `$${Number.isInteger(dollars) ? dollars.toFixed(0) : dollars.toFixed(2)}`;
}

/**
 * The service menu on a provider's page. When services carry a category the
 * categories become a grid of block buttons that filter the list; without
 * categories it is a plain list.
 */
export default function ServiceList({
  services,
  slug,
  booksOpen = true,
}: ServiceListProps): React.JSX.Element {
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("service");
  const highlightRef = useRef<HTMLLIElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Categories in the order their first service appears (services arrive
  // sorted by sortOrder, so the provider controls this).
  const categories = useMemo(() => {
    const seen: string[] = [];
    for (const s of services) {
      const c = s.category?.trim();
      if (c && !seen.includes(c)) seen.push(c);
    }
    return seen;
  }, [services]);
  const hasCategories = categories.length > 1;

  const [active, setActive] = useState<string>(ALL);

  useEffect(() => {
    if (highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);

  const groups = useMemo(() => {
    const map = new Map<string, Service[]>();
    for (const s of services) {
      const key = hasCategories ? s.category?.trim() || UNGROUPED : ALL;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    return [...map.entries()].filter(([key]) => active === ALL || key === active);
  }, [services, hasCategories, active]);

  function pick(category: string): void {
    setActive((prev) => (prev === category ? ALL : category));
    // Bring the list into view on phones, where the buttons fill the screen.
    requestAnimationFrame(() => {
      listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  if (services.length === 0) {
    return (
      <div className="rounded-[24px] border border-dashed border-ink-200 p-10 text-center">
        <p className="font-sans text-sm text-ink-500">No services listed yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {hasCategories && (
        <div
          role="group"
          aria-label="Service categories"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3"
        >
          {categories.map((c) => {
            const selected = active === c;
            return (
              <button
                key={c}
                type="button"
                aria-pressed={selected}
                onClick={() => pick(c)}
                className={cn(
                  "flex min-h-[64px] items-center justify-center rounded-button px-3 py-3 text-center",
                  "font-wide text-xs uppercase leading-tight transition-all duration-200 hover:-translate-y-px",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50",
                  selected
                    ? "bg-rust-400 text-ink-900"
                    : "bg-ink-900 text-cream-50 hover:bg-ink-700",
                )}
              >
                {c}
              </button>
            );
          })}
        </div>
      )}

      <div ref={listRef} className="scroll-mt-6 space-y-8">
        {hasCategories && active !== ALL && (
          <button
            type="button"
            onClick={() => setActive(ALL)}
            className="font-wide text-[11px] uppercase text-ink-500 underline-offset-4 hover:text-ink-900 hover:underline"
          >
            Show all services
          </button>
        )}

        {groups.map(([group, items]) => (
          <section key={group} aria-label={group === ALL ? "Services" : group}>
            {group !== ALL && (
              <h3 className="mb-3 font-wide text-sm uppercase text-heading">{group}</h3>
            )}
            <ul className="divide-y divide-ink-200 overflow-hidden rounded-[24px] border border-ink-200 bg-white/60">
              {items.map((service) => {
                const highlighted = service.id === highlightId;
                return (
                  <li
                    key={service.id}
                    ref={highlighted ? highlightRef : undefined}
                    className={cn(
                      "flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:gap-6 sm:p-6",
                      highlighted && "bg-rust-50",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <h4 className="font-sans text-base font-bold text-ink-900">
                        {service.name}
                      </h4>
                      <p className="mt-0.5 font-sans text-sm font-medium text-ink-700">
                        {formatDuration(service.durationMinutes)} @ {formatPrice(service.priceInCents)}
                      </p>
                      {service.description && (
                        <p className="mt-3 font-sans text-sm leading-relaxed text-ink-500">
                          {service.description}
                        </p>
                      )}
                      {(service.depositType !== "NONE" || service.addOns.length > 0) && (
                        <p className="mt-3 flex flex-wrap gap-2">
                          {service.depositType !== "NONE" && (
                            <span className="rounded-pill bg-rust-50 px-3 py-1 font-sans text-xs font-medium text-ink-900">
                              {service.depositType === "FLAT"
                                ? `${formatPrice(service.depositValue)} deposit`
                                : `${service.depositValue}% deposit`}
                            </span>
                          )}
                          {service.addOns.length > 0 && (
                            <span className="rounded-pill border border-ink-200 px-3 py-1 font-sans text-xs text-ink-700">
                              {service.addOns.length} add-on{service.addOns.length === 1 ? "" : "s"} available
                            </span>
                          )}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0">
                      {booksOpen ? (
                        <a href={`/${slug}/book?service=${service.id}`} className="block">
                          <Button variant="primary" size="sm" className="w-full sm:w-auto">
                            Select
                          </Button>
                        </a>
                      ) : (
                        <Button variant="secondary" size="sm" disabled className="w-full sm:w-auto">
                          Books closed
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
