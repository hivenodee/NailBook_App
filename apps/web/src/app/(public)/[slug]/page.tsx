import React, { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/db";
import type { Metadata } from "next";
import ServiceList from "@/components/ServiceList";
import { PortfolioGrid } from "@/components/PortfolioGrid";
import { Button } from "@/components/ui/Button";
import {
  Banknote,
  CalendarCheck,
  CalendarX,
  Clock,
  Info,
  Instagram,
  MapPin,
  Phone,
  type LucideIcon,
} from "lucide-react";
import { getPageTheme } from "@/lib/page-themes";
import { parsePageNotes, socialHandle, type PageNote } from "@/lib/page-content";

type Props = {
  params: Promise<{ slug: string }>;
};

async function getProvider(slug: string) {
  return prisma.provider.findUnique({
    where: { slug },
    include: {
      user: { select: { firstName: true, lastName: true, avatarUrl: true } },
      services: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: {
          addOns: { where: { isActive: true } },
        },
      },
      mediaAssets: {
        where: { isHidden: false },
        orderBy: { sortOrder: "asc" },
        take: 20,
      },
    },
  });
}

async function getReviewStats(providerId: string) {
  const reviews = await prisma.feedback.findMany({
    where: { providerId, isPublic: true, rating: { not: null } },
    select: { rating: true },
  });
  const count = await prisma.feedback.count({
    where: { providerId, isPublic: true },
  });
  if (reviews.length === 0) return { avgRating: null, count };
  const avg = reviews.reduce((s, r) => s + r.rating!, 0) / reviews.length;
  return { avgRating: Math.round(avg * 10) / 10, count };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const provider = await getProvider(slug);
  if (!provider) return { title: "Not found" };

  const description = provider.bio || `Book with ${provider.businessName} on PoroBook.`;
  // Fall back to brand hero image when the provider hasn't uploaded a cover.
  const ogImages = provider.coverImageUrl
    ? [{ url: provider.coverImageUrl, alt: provider.businessName }]
    : [{ url: "/brand/editorial-hands-marble.jpeg", alt: "PoroBook" }];

  return {
    title: provider.businessName,
    description,
    openGraph: {
      title: provider.businessName,
      description,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: provider.businessName,
      description,
      images: ogImages.map((i) => i.url),
    },
  };
}

export default async function ProviderPage({ params }: Props): Promise<React.JSX.Element> {
  const { slug } = await params;
  const provider = await getProvider(slug);
  if (!provider) notFound();

  const reviewStats = await getReviewStats(provider.id);
  const theme = getPageTheme(provider.pageTheme);

  // Cheapest service price for the sticky-bar preview.
  const minPriceCents =
    provider.services.length > 0
      ? Math.min(...provider.services.map((s) => s.priceInCents))
      : null;

  const firstName = provider.user.firstName?.trim() || provider.businessName;
  const policies = parsePageNotes(provider.policies);
  const policyCards = policies.length > 0 ? policies : defaultPolicies(provider);
  const prepNotes = parsePageNotes(provider.prepNotes);
  const instagram = socialHandle(provider.instagramUrl);
  const tiktok = socialHandle(provider.tiktokUrl);

  return (
    <main className="min-h-screen bg-cream-50 pb-28 text-ink-900 lg:pb-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        {/* ─── Wordmark ─── */}
        <p className="py-6 text-center font-wide text-base uppercase text-heading sm:text-lg">
          {provider.businessName}
        </p>

        {/* ─── Hero ─── */}
        <header className="animate-fade-in-up">
          {provider.coverImageUrl ? (
            <div className="relative aspect-[2/1] overflow-hidden rounded-[28px] bg-cream-100 sm:aspect-[2000/928]">
              <Image
                src={provider.coverImageUrl}
                alt={`Work by ${provider.businessName}`}
                fill
                priority
                sizes="(min-width: 768px) 720px, 100vw"
                className="object-cover"
              />
            </div>
          ) : (
            <div
              aria-hidden
              className="relative h-36 overflow-hidden rounded-[28px] bg-ink-900 sm:h-48"
            >
              <div className="absolute -top-24 right-[-6%] h-72 w-72 rounded-pill bg-rust-400/40 blur-3xl" />
              <div className="absolute -bottom-28 left-[-4%] h-56 w-56 rounded-pill border-[28px] border-cream-50/5" />
            </div>
          )}

          {provider.announcement && (
            <p className="px-2 pt-4 text-center font-wide text-[11px] uppercase leading-snug text-heading sm:text-sm">
              {provider.announcement}
            </p>
          )}

          {!provider.booksOpen && (
            <div className="mt-4 rounded-[20px] border border-ink-200 bg-rust-50 px-5 py-4 text-center">
              <p className="font-wide text-xs uppercase text-ink-900">
                Books are currently closed
              </p>
              {provider.booksOpenAt && (
                <p className="mt-1 font-sans text-xs text-ink-700">
                  Books open{" "}
                  {new Date(provider.booksOpenAt).toLocaleString("en-US", {
                    weekday: "long",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                    timeZone: provider.timezone,
                  })}
                </p>
              )}
            </div>
          )}
        </header>

        {/* ─── Meet your stylist ─── */}
        <section
          aria-labelledby="meet-heading"
          className="mt-8 grid items-center gap-6 rounded-[28px] bg-white/50 p-4 sm:grid-cols-[5fr_7fr] sm:gap-8 sm:p-6"
        >
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[260px] overflow-hidden rounded-[24px] bg-ink-900 sm:max-w-none">
            {provider.user.avatarUrl ? (
              <Image
                src={provider.user.avatarUrl}
                alt={firstName}
                fill
                sizes="(min-width: 640px) 280px, 260px"
                className="object-cover object-top"
              />
            ) : (
              <span className="absolute inset-0 flex items-center justify-center font-wide text-6xl uppercase text-cream-50">
                {provider.businessName.slice(0, 1)}
              </span>
            )}
          </div>

          <div className="text-center">
            <h1 id="meet-heading">
              <span className="block font-sans text-lg uppercase tracking-[0.12em] text-heading sm:text-xl">
                {meetLabel(provider.category)}
              </span>
              {theme.scriptName ? (
                <span className="mt-1 block font-script text-7xl leading-[1.1] text-ink-900 sm:text-8xl">
                  {firstName}
                </span>
              ) : (
                <span className="mt-2 block font-wide text-3xl uppercase leading-none text-ink-900 sm:text-4xl">
                  {firstName}
                </span>
              )}
            </h1>

            {provider.isVerified && (
              <p className="mt-3">
                <span className="inline-flex rounded-pill bg-rust-50 px-3 py-1 font-sans text-xs font-semibold uppercase tracking-wide text-ink-900">
                  Verified
                </span>
              </p>
            )}

            {provider.bio && (
              <p className="mt-4 whitespace-pre-line font-sans text-sm leading-relaxed text-ink-700 sm:text-[15px]">
                {provider.bio}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 font-sans text-sm text-ink-500">
              {provider.locationAddress && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={14} aria-hidden="true" />
                  {provider.locationAddress}
                </span>
              )}
              {reviewStats.count > 0 && reviewStats.avgRating !== null && (
                <Link
                  href={`/${slug}/reviews`}
                  className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline"
                >
                  <Stars rating={reviewStats.avgRating} />
                  <span className="font-semibold text-ink-900">{reviewStats.avgRating}</span>
                  <span>
                    ({reviewStats.count} review{reviewStats.count !== 1 ? "s" : ""})
                  </span>
                </Link>
              )}
            </div>

            {provider.booksOpen && provider.services.length > 0 && (
              <a href="#services" className="mt-6 hidden lg:inline-block">
                <Button variant="primary" size="md">
                  Book an appointment
                </Button>
              </a>
            )}
          </div>
        </section>

        {/* ─── Booking policies ─── */}
        <section aria-labelledby="policies-heading" className="mt-16">
          <h2 id="policies-heading" className="text-center">
            <span className="block font-sans text-base uppercase tracking-[0.08em] text-ink-700 sm:text-lg">
              All about our
            </span>
            <span className="mt-1 block font-wide text-[2rem] uppercase leading-none text-rust-400 sm:text-6xl">
              Booking policies
            </span>
          </h2>
          <div
            className={
              policyCards.length >= 4
                ? "mt-10 grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4"
                : "mt-10 grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-3"
            }
          >
            {policyCards.map((note) => {
              const Icon = policyIcon(note.title);
              return (
                <div key={note.title} className="text-center">
                  <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-pill bg-ink-900 text-cream-50">
                    <Icon size={34} strokeWidth={1.6} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-wide text-sm uppercase text-ink-900">
                    {note.title}
                  </h3>
                  <p className="mt-2 font-sans text-sm leading-relaxed text-ink-700">
                    <RichLine text={note.body} />
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ─── Services ─── */}
        <section id="services" aria-labelledby="services-heading" className="mt-16 scroll-mt-6">
          <h2
            id="services-heading"
            className="text-center font-wide text-5xl uppercase leading-none text-heading sm:text-7xl"
          >
            Services
          </h2>
          <div className="mt-8">
            <Suspense
              fallback={
                <div className="space-y-3">
                  {provider.services.slice(0, 4).map((s) => (
                    <div key={s.id} className="skeleton-shimmer h-24 rounded-[24px]" />
                  ))}
                </div>
              }
            >
              <ServiceList
                services={provider.services}
                slug={slug}
                booksOpen={provider.booksOpen}
              />
            </Suspense>
          </div>
        </section>

        {/* ─── Portfolio ─── */}
        <section aria-labelledby="work-heading" className="mt-16">
          <h2
            id="work-heading"
            className="mb-6 text-center font-wide text-2xl uppercase leading-none text-ink-300 sm:text-3xl"
          >
            Recent work
          </h2>
          {provider.mediaAssets.length > 0 ? (
            <PortfolioGrid assets={provider.mediaAssets} />
          ) : (
            <div className="rounded-[24px] border border-dashed border-ink-200 p-10 text-center">
              <p className="font-sans text-sm text-ink-500">No portfolio photos yet</p>
            </div>
          )}
        </section>

        {/* ─── Before your appointment ─── */}
        {prepNotes.length > 0 && (
          <section aria-labelledby="prep-heading" className="mt-16">
            <h2
              id="prep-heading"
              className="text-center font-wide text-[2rem] uppercase leading-[0.95] sm:text-6xl"
            >
              <span className="block text-ink-300">Before your</span>
              <span className="block text-rust-400">Appointment</span>
            </h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {prepNotes.map((note, i) => (
                <div
                  key={note.title}
                  className="rounded-[24px] p-6 text-center sm:[&:last-child:nth-child(odd)]:col-span-2"
                  style={{ backgroundColor: `var(--tint-${(i % 4) + 1})` }}
                >
                  {/* Tints are light in every theme, so the text is fixed dark. */}
                  <h3 className="font-wide text-base uppercase text-[#2E2E2E]">
                    {note.title}
                  </h3>
                  <p className="mt-2 font-sans text-sm leading-relaxed text-[#3D3D3D]">
                    <RichLine text={note.body} />
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ─── Terms ─── */}
        {provider.terms && (
          <section aria-label="Terms and conditions" className="mt-10">
            <details className="group rounded-[24px] border border-ink-200 bg-white/60">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-wide text-xs uppercase text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500 sm:p-6">
                Terms and conditions
                <span aria-hidden="true" className="font-sans text-xl leading-none transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="whitespace-pre-line border-t border-ink-200 p-5 font-sans text-sm leading-relaxed text-ink-700 sm:p-6">
                {provider.terms}
              </p>
            </details>
          </section>
        )}

        {/* ─── Stay connected ─── */}
        <section
          aria-labelledby="connect-heading"
          className="mt-16 rounded-[28px] bg-ink-900 p-6 text-cream-50 sm:p-10"
        >
          <h2
            id="connect-heading"
            className="font-wide text-3xl uppercase leading-[0.95] text-ink-300 sm:text-5xl"
          >
            Stay connected
            <br />
            with us
          </h2>
          <dl className="mt-8 grid gap-6 sm:grid-cols-3">
            {provider.contactPhone && (
              <ContactItem icon={Phone} label="Phone">
                <a href={`tel:${provider.contactPhone.replace(/[^\d+]/g, "")}`} className="hover:underline underline-offset-4">
                  {provider.contactPhone}
                </a>
              </ContactItem>
            )}
            {provider.locationAddress && (
              <ContactItem icon={MapPin} label="Location">
                {provider.locationAddress}
              </ContactItem>
            )}
            {(instagram || tiktok) && (
              <ContactItem icon={Instagram} label="Follow">
                {instagram && (
                  <a href={provider.instagramUrl!} target="_blank" rel="noopener noreferrer" className="block hover:underline underline-offset-4">
                    {instagram}
                  </a>
                )}
                {tiktok && (
                  <a href={provider.tiktokUrl!} target="_blank" rel="noopener noreferrer" className="block hover:underline underline-offset-4">
                    TikTok {tiktok}
                  </a>
                )}
              </ContactItem>
            )}
          </dl>
          {provider.booksOpen && provider.services.length > 0 && (
            <a
              href="#services"
              className="mt-8 inline-flex h-12 items-center justify-center rounded-button bg-rust-400 px-6 font-wide text-xs uppercase tracking-[0.03em] text-ink-900 transition-all duration-200 hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream-50 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900"
            >
              Book an appointment
            </a>
          )}
        </section>
      </div>

      {/* ─── Sticky Book Now bar ─── */}
      {provider.booksOpen && (
        <StickyBookBar minPriceCents={minPriceCents} />
      )}
    </main>
  );
}

// ─── Local helpers ─────────────────────────────────────────────

function meetLabel(category: string): string {
  switch (category) {
    case "HAIR":
      return "Meet your stylist";
    case "NAILS":
      return "Meet your nail tech";
    case "ESTHETICS":
      return "Meet your esthetician";
    case "BROWS_LASHES":
      return "Meet your artist";
    case "MASSAGE":
      return "Meet your therapist";
    default:
      return "Meet your pro";
  }
}

/** Policy cards for providers who have not written their own. */
function defaultPolicies(provider: {
  cancellationHours: number;
  arrivalGraceMinutes: number;
  acceptsCard: boolean;
  acceptsApplePay: boolean;
  acceptsGooglePay: boolean;
  acceptsCashAppPay: boolean;
  acceptsCash: boolean;
}): PageNote[] {
  const methods = [
    provider.acceptsCard && "card",
    provider.acceptsApplePay && "Apple Pay",
    provider.acceptsGooglePay && "Google Pay",
    provider.acceptsCashAppPay && "Cash App Pay",
    provider.acceptsCash && "cash",
  ].filter(Boolean) as string[];
  return [
    {
      title: "Cancellations",
      body: `Please cancel or reschedule at least **${provider.cancellationHours} hours** before your appointment.`,
    },
    {
      title: "Payments",
      body:
        methods.length > 0
          ? `Accepted: ${methods.join(", ")}.`
          : "Ask your pro how they take payment.",
    },
    {
      title: "Late policy",
      body: `A **${provider.arrivalGraceMinutes}-minute** grace period is allowed after your start time.`,
    },
  ];
}

function policyIcon(title: string): LucideIcon {
  const t = title.toLowerCase();
  if (t.includes("cancel") || t.includes("no-show") || t.includes("no show")) return CalendarX;
  if (t.includes("pay") || t.includes("deposit")) return Banknote;
  if (t.includes("late") || t.includes("grace") || t.includes("time")) return Clock;
  if (t.includes("appointment") || t.includes("book")) return CalendarCheck;
  return Info;
}

/** Renders **bold** spans in provider-written text. Nothing else is parsed. */
function RichLine({ text }: { text: string }): React.JSX.Element {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <strong key={i} className="font-semibold text-ink-900">
            {part}
          </strong>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

function ContactItem({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div>
      <dt className="flex items-center gap-2 font-wide text-[11px] uppercase text-cream-50">
        <Icon size={14} aria-hidden="true" />
        {label}
      </dt>
      <dd className="mt-1.5 font-sans text-base text-cream-50/90">{children}</dd>
    </div>
  );
}

function Stars({ rating }: { rating: number }): React.JSX.Element {
  const filled = Math.round(rating);
  return (
    <span className="flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((s) => (
        <span key={s} className={s <= filled ? "text-rust-500" : "text-ink-200"}>
          ★
        </span>
      ))}
    </span>
  );
}

function StickyBookBar({
  minPriceCents,
}: {
  minPriceCents: number | null;
}): React.JSX.Element {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-ink-200 bg-cream-50 px-4 py-3 lg:hidden safe-bottom">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
        {minPriceCents !== null ? (
          <div className="flex flex-col leading-tight">
            <span className="font-sans text-[10px] uppercase tracking-wide text-ink-500">
              Starts at
            </span>
            <span className="font-sans text-2xl font-semibold tracking-tight text-ink-900">
              ${(minPriceCents / 100).toFixed(0)}
            </span>
          </div>
        ) : (
          <span className="font-sans text-sm text-ink-500">Choose a service to begin</span>
        )}

        <a href="#services" className="shrink-0">
          <Button variant="primary" size="md">
            Book now
          </Button>
        </a>
      </div>
    </div>
  );
}
