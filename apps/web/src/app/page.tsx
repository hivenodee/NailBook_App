"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type Variants,
} from "framer-motion";
import { ArrowRight, CalendarCheck, Check, Instagram, Link2, Star } from "lucide-react";
import { cn } from "@/lib/cn";
import { isInviteOnly, isLandingOnly } from "@/lib/launch-mode";
import { SignedIn, SignedOut, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { BETA_HINT_COOKIE } from "@/lib/beta";
import { Button } from "@/components/ui/Button";
import { Heading } from "@/components/ui/Heading";
import { Logo } from "@/components/ui/Logo";
import { FastBookingArt } from "@/components/ui/value-art/FastBookingArt";
import { SecurePaymentArt } from "@/components/ui/value-art/SecurePaymentArt";
import { NoAppArt } from "@/components/ui/value-art/NoAppArt";

// ─── Motion presets ────────────────────────────────────────────
// Per SKILL: 300ms ease-out fade + 8px slide-up; 50ms stagger.
const fadeUp: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" } },
};

const stagger: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05 } },
};

// ─── Data ──────────────────────────────────────────────────────
// Featured-provider data is illustrative for the static landing.
// Real data should come from /api/providers/search.
const FEATURED_PROVIDERS = [
  {
    name: "Imani Brooks",
    slug: "imani-brooks",
    specialty: "Sculpted gel art",
    location: "Brooklyn, NY",
    rating: 4.9,
    photo: "/brand/editorial-portrait-salon-young.jpeg",
  },
  {
    name: "Maya Johnson",
    slug: "maya-johnson",
    specialty: "Volume lash extensions",
    location: "Atlanta, GA",
    rating: 4.8,
    photo: "/brand/editorial-portrait-lashes.jpeg",
  },
  {
    name: "Zora Henderson",
    slug: "zora-henderson",
    specialty: "Editorial nail design",
    location: "Los Angeles, CA",
    rating: 5.0,
    photo: "/brand/editorial-portrait-salon.jpeg",
  },
  {
    name: "Ava Williams",
    slug: "ava-williams",
    specialty: "Brow architecture",
    location: "Chicago, IL",
    rating: 4.9,
    photo: "/brand/editorial-mirror-selfie-02.jpeg",
  },
] as const;

const HOW_IT_WORKS = [
  {
    n: "01",
    title: "Browse",
    description:
      "Find providers near you by style, availability, and the work in their portfolio.",
    photo: "/brand/editorial-salon-interior.jpeg",
    alt: "Salon interior with arched windows and rust velvet styling chairs",
  },
  {
    n: "02",
    title: "Book",
    description:
      "Pick a service and a time. Pay your deposit. Get a confirmation in seconds.",
    photo: "/brand/editorial-hands-cup-02.jpeg",
    alt: "Hands cradling a cream-and-rust ceramic cup, gold-leaf nail art",
  },
  {
    n: "03",
    title: "Glow up",
    description:
      "Show up, get the work, walk out. We handle the rest behind the scenes.",
    photo: "/brand/editorial-leaving-salon.jpeg",
    alt: "Sitter caught mid-laugh leaving a glass storefront, fresh manicure",
  },
] as const;

// ─── Page ──────────────────────────────────────────────────────
export default function HomePage(): React.JSX.Element {
  return (
    <main className="min-h-screen bg-cream-50 text-ink-900">
      <SiteNav />
      <InviteBanner />
      <Hero />
      <ValueProps />
      <FeaturedProviders />
      <HowItWorks />
      <FinalCta />
      <SiteFooter />
    </main>
  );
}

// ─── Sections ──────────────────────────────────────────────────

/**
 * Main call to action. In landing-only launch mode there is nothing to
 * navigate to yet, so it renders as a static "launching soon" pill instead
 * of a link into the (gated) explore page.
 */
type InviteParam = "accepted" | "invalid" | "required" | null;

/**
 * Client-side read of the beta state. The signed invite cookie is httpOnly,
 * so the invite route also sets a plain hint cookie for UI purposes. The
 * `?invite=` query param carries the result of visiting an invite link.
 */
function useBetaState(): { invited: boolean; param: InviteParam } {
  const [state, setState] = React.useState<{ invited: boolean; param: InviteParam }>({
    invited: false,
    param: null,
  });
  React.useEffect(() => {
    const invited = document.cookie.split("; ").some((c) => c.startsWith(`${BETA_HINT_COOKIE}=`));
    const raw = new URLSearchParams(window.location.search).get("invite");
    const param: InviteParam =
      raw === "accepted" || raw === "invalid" || raw === "required" ? raw : null;
    setState({ invited, param });
  }, []);
  return state;
}

function SignUpCta({ size = "lg", label = "Create your account" }: { size?: "sm" | "md" | "lg"; label?: string }): React.JSX.Element {
  return (
    <>
      <SignedOut>
        <SignUpButton mode="modal" forceRedirectUrl="/onboarding">
          <Button variant="primary" size={size}>
            {label}
          </Button>
        </SignUpButton>
      </SignedOut>
      <SignedIn>
        <Link href="/dashboard">
          <Button variant="primary" size={size}>
            Go to your dashboard
          </Button>
        </Link>
      </SignedIn>
    </>
  );
}

function InviteOnlyPill({ onDark = false }: { onDark?: boolean }): React.JSX.Element {
  return (
    <div className="flex flex-col items-center gap-3">
      <span
        className={cn(
          "inline-flex items-center gap-2 rounded-pill border border-ink-200 bg-cream-50",
          "px-5 py-3 font-sans text-sm font-medium text-ink-900 shadow-card",
        )}
      >
        <span className="h-2 w-2 rounded-pill bg-rust-400" aria-hidden />
        Private beta: invite only
      </span>
      <a
        href="mailto:hello@porobook.com?subject=Porobook%20beta%20invite"
        className={cn(
          "font-sans text-sm underline-offset-4 hover:underline",
          onDark ? "text-ink-300" : "text-ink-500",
        )}
      >
        Request an invite
      </a>
    </div>
  );
}

/**
 * Main call to action.
 * - landing mode: static "launching soon" pill, nothing to navigate to yet
 * - invite mode: sign up for invited visitors, invite-only pill for everyone else
 * - full mode: link into explore
 */
function PrimaryCta({ onDark = false }: { onDark?: boolean }): React.JSX.Element {
  const { invited } = useBetaState();
  if (isLandingOnly) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-2 rounded-pill border border-ink-200 bg-cream-50",
          "px-5 py-3 font-sans text-sm font-medium text-ink-900 shadow-card",
        )}
      >
        <span className="h-2 w-2 rounded-pill bg-rust-400" aria-hidden />
        Launching soon
      </span>
    );
  }
  if (isInviteOnly) {
    return invited ? <SignUpCta /> : <InviteOnlyPill onDark={onDark} />;
  }
  return (
    <Link href="/explore">
      <Button variant="primary" size="lg">
        Find a provider
      </Button>
    </Link>
  );
}

/** Result banner shown after visiting an invite link or being bounced by the gate. */
function InviteBanner(): React.JSX.Element | null {
  const { param } = useBetaState();
  if (!param) return null;
  const copy: Record<Exclude<InviteParam, null>, { title: string; body: string }> = {
    accepted: {
      title: "You're invited.",
      body: "Create your account to start setting up your booking page.",
    },
    invalid: {
      title: "That invite link is no longer valid.",
      body: "It may have expired or already been used. Ask us for a fresh one.",
    },
    required: {
      title: "Porobook is in private beta.",
      body: "You need an invite link to continue. If you have one, open it again on this device.",
    },
  };
  const { title, body } = copy[param];
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-6">
      <div
        role="status"
        className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 rounded-lg border border-ink-200 bg-cream-50 px-6 py-4 shadow-card"
      >
        <div className="flex-1">
          <p className="font-sans text-sm font-medium text-ink-900">{title}</p>
          <p className="font-sans text-sm text-ink-500">{body}</p>
        </div>
        {param === "accepted" ? (
          <SignUpCta size="md" />
        ) : (
          <a
            href="mailto:hello@porobook.com?subject=Porobook%20beta%20invite"
            className="font-sans text-sm text-ink-700 underline-offset-4 hover:underline"
          >
            Request an invite
          </a>
        )}
      </div>
    </div>
  );
}

function SiteNav(): React.JSX.Element {
  const { invited } = useBetaState();
  const canSignUp = !isInviteOnly || invited;
  return (
    <div className="sticky top-0 z-40 mx-auto max-w-7xl px-4 sm:px-6 pt-4 pb-4">
    <nav className="flex items-center justify-between rounded-pill border border-ink-200 bg-cream-50 pl-6 pr-3 sm:pl-8 sm:pr-3 py-2.5 shadow-soft">
      <Logo />
      {isLandingOnly ? (
        <span className="text-label text-ink-500">Launching soon</span>
      ) : (
        <div className="flex items-center gap-4 sm:gap-6 text-sm font-sans font-medium">
          <Link
            href="/explore"
            className="text-ink-700 hover:text-ink-900 transition-colors"
          >
            Explore
          </Link>
          <SignedOut>
            <SignInButton mode="modal" forceRedirectUrl="/dashboard">
              <button
                type="button"
                className="text-ink-700 hover:text-ink-900 transition-colors"
              >
                Sign in
              </button>
            </SignInButton>
            {canSignUp ? (
              <SignUpButton mode="modal" forceRedirectUrl="/onboarding">
                <Button variant="secondary" size="sm">
                  Sign up
                  <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden />
                </Button>
              </SignUpButton>
            ) : (
              <span className="text-label text-ink-500">Invite only</span>
            )}
          </SignedOut>
          <SignedIn>
            <Link
              href="/dashboard"
              className="text-ink-700 hover:text-ink-900 transition-colors"
            >
              Dashboard
            </Link>
            <UserButton />
          </SignedIn>
        </div>
      )}
    </nav>
    </div>
  );
}

function Hero(): React.JSX.Element {
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  // Translate the hero image up to 40px down as the user scrolls the first
  // 600px of the page. Disabled when the user prefers reduced motion.
  const parallaxY = useTransform(scrollY, [0, 600], [0, 40]);

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 pb-10 md:pb-16">
      {/* One black stage holds the whole hero. The photo sits in an arch that
          grows out of its bottom edge, with a booking-page mock leaning on it. */}
      <div className="relative overflow-hidden rounded-[32px] md:rounded-[44px] bg-ink-900 text-cream-50">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 right-[-8%] h-[520px] w-[520px] rounded-pill bg-rust-400/30 blur-3xl"
        />
        <div className="relative grid grid-cols-1 lg:grid-cols-12">
          <motion.div
            className="lg:col-span-7 px-7 pt-10 pb-4 sm:px-12 sm:pt-14 lg:py-24 lg:pl-16 space-y-7"
            initial="hidden"
            animate="visible"
            variants={stagger}
          >
            <motion.div variants={fadeUp} aria-hidden>
              <span className="inline-flex items-center gap-2 rounded-pill border border-cream-50/20 bg-cream-50/10 py-1.5 pl-1.5 pr-4 font-sans text-sm text-cream-50">
                <span className="flex h-6 w-6 items-center justify-center rounded-pill bg-rust-400 text-ink-900">
                  <Link2 className="h-3.5 w-3.5" strokeWidth={2.5} />
                </span>
                porobook.com/<span className="-ml-2 text-rust-400">yourname</span>
              </span>
            </motion.div>

            <motion.div variants={fadeUp}>
              <Heading
                variant="display"
                className="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-[-0.04em] text-cream-50"
              >
                Your next chapter,<br />
                <span className="text-rust-400">booked in minutes</span>.
              </Heading>
            </motion.div>

            <motion.p
              variants={fadeUp}
              className="font-sans text-lg text-ink-300 max-w-md leading-relaxed"
            >
              PoroBook connects you with Black beauty professionals who treat
              their craft like an art form. Find your next provider, book in
              seconds, and walk in already glowing.
            </motion.p>

            <motion.div variants={fadeUp} className="flex justify-start">
              <PrimaryCta onDark />
            </motion.div>
          </motion.div>

          <motion.div
            className="lg:col-span-5 relative h-[440px] sm:h-[520px] lg:h-auto lg:min-h-[640px]"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          >
            {/* Arch photo */}
            <div className="absolute bottom-0 right-6 sm:right-12 lg:right-14 h-[88%] w-[68%] sm:w-[52%] lg:w-[70%] overflow-hidden rounded-t-pill bg-ink-700">
              <motion.div className="absolute inset-0" style={reduce ? undefined : { y: parallaxY }}>
                <Image
                  src="/brand/editorial-hands-cup.jpeg"
                  alt="Two hands cradling a cream stoneware mug, golden-hour rim light, fresh nail art"
                  fill
                  sizes="(min-width: 1024px) 30vw, 70vw"
                  priority
                  className="object-cover scale-110"
                />
              </motion.div>
            </div>

            <BookingMock className="absolute bottom-[-28px] left-5 sm:left-[14%] lg:left-[-36px] -rotate-6" />

            <div
              aria-hidden
              className="absolute right-3 sm:right-8 lg:right-5 top-[22%] rotate-6 flex items-center gap-3 rounded-lg bg-cream-50 px-4 py-3 text-ink-900 shadow-float"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-pill bg-rust-400 text-ink-900">
                <Check className="h-5 w-5" strokeWidth={2.5} />
              </span>
              <span className="font-display text-sm leading-tight">
                Deposit paid<br />
                <span className="font-sans font-normal text-ink-500">No app needed</span>
              </span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

/**
 * Decorative phone showing what a client sees on a provider's link. Static and
 * illustrative, hidden from assistive tech. Not a live booking widget.
 */
function BookingMock({ className }: { className?: string }): React.JSX.Element {
  return (
    <div
      aria-hidden
      className={cn(
        "w-[212px] rounded-[34px] border-[6px] border-ink-700 bg-cream-50 p-4 pb-6 text-ink-900 shadow-float",
        className,
      )}
    >
      <div className="mx-auto mb-4 h-1.5 w-14 rounded-pill bg-ink-200" />
      <div className="flex items-center gap-2.5">
        <span className="h-9 w-9 rounded-pill bg-rust-400" />
        <span className="leading-tight">
          <span className="block font-display text-sm">Imani Brooks</span>
          <span className="block font-sans text-[11px] text-ink-500">Sculpted gel art</span>
        </span>
      </div>
      <div className="mt-4 space-y-2 font-sans text-xs">
        <div className="flex items-center justify-between rounded-md border-2 border-ink-900 px-3 py-2">
          <span className="font-semibold">Gel set</span>
          <span>$65</span>
        </div>
        <div className="flex items-center justify-between rounded-md border border-ink-200 px-3 py-2 text-ink-500">
          <span>Fill</span>
          <span>$45</span>
        </div>
      </div>
      <div className="mt-3 flex gap-1.5 font-sans text-[11px]">
        <span className="rounded-pill border border-ink-200 px-2.5 py-1 text-ink-500">10:00</span>
        <span className="rounded-pill bg-ink-900 px-2.5 py-1 font-semibold text-cream-50">11:30</span>
        <span className="rounded-pill border border-ink-200 px-2.5 py-1 text-ink-500">1:00</span>
      </div>
      <div className="mt-4 flex h-9 items-center justify-center gap-1.5 rounded-pill bg-rust-400 font-sans text-xs font-semibold text-ink-900">
        <CalendarCheck className="h-3.5 w-3.5" strokeWidth={2.5} />
        Pay $20 deposit
      </div>
    </div>
  );
}

function ValueProps(): React.JSX.Element {
  // Bento: one tall black tile, an orange tile and a grey tile stacked beside it.
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-10 md:py-16">
      <motion.div
        className="grid grid-cols-1 md:grid-cols-5 md:grid-rows-2 gap-4"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        variants={stagger}
      >
        <motion.div
          variants={fadeUp}
          className="relative overflow-hidden md:col-span-3 md:row-span-2 rounded-[32px] bg-ink-900 p-8 md:p-12 flex flex-col justify-between min-h-[320px] md:min-h-[460px]"
        >
          <FastBookingArt className="h-24 w-24 md:h-32 md:w-32 text-rust-400" />
          <span
            aria-hidden
            className="pointer-events-none absolute -right-6 -top-10 font-display text-[220px] md:text-[300px] font-extrabold leading-none text-cream-50/5"
          >
            60
          </span>
          <div className="relative">
            <Heading variant="h1" as="h2" className="text-cream-50 md:text-5xl">
              Book in 60 seconds
            </Heading>
            <p className="font-sans text-base md:text-lg text-ink-300 mt-3 leading-relaxed max-w-md">
              Pick a service, pick a time, you&apos;re done. No back-and-forth, no waiting on a callback.
            </p>
          </div>
        </motion.div>

        <motion.div
          variants={fadeUp}
          className="md:col-span-2 rounded-[32px] bg-rust-400 p-8 text-ink-900 flex gap-6 items-start"
        >
          <SecurePaymentArt className="shrink-0 text-ink-900" />
          <div>
            <Heading variant="h3" as="h2">Stripe payments</Heading>
            <p className="font-sans text-base text-ink-900/80 mt-2 leading-relaxed">
              Card, Apple Pay, Cash App. Deposits held safely until your appointment is confirmed.
            </p>
          </div>
        </motion.div>

        <motion.div
          variants={fadeUp}
          className="md:col-span-2 rounded-[32px] bg-cream-100 p-8 flex gap-6 items-start"
        >
          <NoAppArt className="shrink-0 text-ink-900" />
          <div>
            <Heading variant="h3" as="h2">No app needed</Heading>
            <p className="font-sans text-base text-ink-500 mt-2 leading-relaxed">
              Open your provider&apos;s link, book, and you&apos;re set. Save it for next time.
            </p>
          </div>
        </motion.div>
      </motion.div>
    </section>
  );
}

// Each featured card gets its own photo shape and drop, so the row reads as a
// lineup of people and not a product grid.
const PROVIDER_SHAPES = [
  // The arch radii are elliptical: 37.5% of the height is half the width at 3:4.
  {
    photo: "[border-radius:50%_50%_28px_28px/37.5%_37.5%_28px_28px]",
    badge: "left-3 bottom-3",
    offset: "lg:mt-0",
  },
  { photo: "rounded-[28px]", badge: "left-3 bottom-3", offset: "lg:mt-14" },
  {
    photo: "[border-radius:28px_28px_50%_50%/28px_28px_37.5%_37.5%]",
    badge: "left-3 top-3",
    offset: "lg:mt-0",
  },
  { photo: "rounded-[28px] rounded-tr-[120px]", badge: "left-3 bottom-3", offset: "lg:mt-14" },
] as const;

function FeaturedProviders(): React.JSX.Element {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16 md:py-24">
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.1 }}
        variants={stagger}
      >
        <motion.div
          variants={fadeUp}
          className="mb-10 md:mb-14 grid grid-cols-1 md:grid-cols-2 gap-6 md:items-end"
        >
          <div>
            <p className="inline-flex rounded-pill bg-rust-50 px-3 py-1 text-xs font-sans font-semibold uppercase tracking-wide text-rust-500 mb-4">
              Featured
            </p>
            <Heading variant="h1" as="h2" className="md:text-5xl">
              Providers worth the trip.
            </Heading>
          </div>
          <p className="font-sans text-base text-ink-500 leading-relaxed md:max-w-sm md:justify-self-end">
            A curated handful of artists shaping the standard. New names added
            every week.
          </p>
        </motion.div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-10 md:gap-x-6">
          {FEATURED_PROVIDERS.map((p, i) => {
            const shape = PROVIDER_SHAPES[i % PROVIDER_SHAPES.length]!;
            return (
              <motion.article key={p.slug} variants={fadeUp} className={cn("group", shape.offset)}>
                {isLandingOnly ? (
                  <div className="block">
                    <ProviderCardBody p={p} photoShape={shape.photo} badgePosition={shape.badge} />
                  </div>
                ) : (
                  <Link href={`/${p.slug}`} className="block">
                    <ProviderCardBody p={p} photoShape={shape.photo} badgePosition={shape.badge} />
                  </Link>
                )}
              </motion.article>
            );
          })}
        </div>
      </motion.div>
    </section>
  );
}

function ProviderCardBody({
  p,
  photoShape,
  badgePosition,
}: {
  p: (typeof FEATURED_PROVIDERS)[number];
  photoShape: string;
  badgePosition: string;
}): React.JSX.Element {
  return (
    <>
      <div className={cn("relative aspect-[3/4] overflow-hidden bg-cream-100", photoShape)}>
        <Image
          src={p.photo}
          alt={`${p.name}, ${p.specialty}, ${p.location}`}
          fill
          sizes="(min-width: 1024px) 25vw, 50vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <span
          className={cn(
            "absolute inline-flex items-center gap-1 rounded-pill bg-cream-50 px-2.5 py-1 font-sans text-xs font-semibold text-ink-900 shadow-card",
            badgePosition,
          )}
        >
          <Star className="h-3 w-3 text-rust-400" fill="currentColor" strokeWidth={0} />
          {p.rating.toFixed(1)}
        </span>
      </div>
      <div className="pt-4 px-1">
        <Heading variant="h4" as="h3" className="group-hover:text-rust-500 transition-colors">
          {p.name}
        </Heading>
        <p className="mt-0.5 font-sans text-sm text-ink-500">{p.specialty}</p>
        <p className="mt-0.5 font-sans text-sm text-ink-300">{p.location}</p>
      </div>
    </>
  );
}

function HowItWorks(): React.JSX.Element {
  // Zig-zag rows on a grey slab: photo and copy swap sides each step.
  return (
    <section id="how-it-works" className="mx-auto max-w-7xl px-4 sm:px-6 py-10 md:py-16">
      <motion.div
        className="rounded-[32px] md:rounded-[44px] bg-cream-100 px-6 py-14 sm:px-10 md:px-16 md:py-20"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={stagger}
      >
        <motion.div variants={fadeUp} className="mb-12 md:mb-16 text-center">
          <p className="inline-flex rounded-pill bg-ink-900 px-3 py-1 text-xs font-sans font-semibold uppercase tracking-wide text-cream-50 mb-4">
            How it works
          </p>
          <Heading variant="h1" as="h2" className="md:text-5xl">
            Three steps, no friction.
          </Heading>
        </motion.div>

        <div className="space-y-12 md:space-y-6">
          {HOW_IT_WORKS.map((step, i) => (
            <motion.div
              key={step.n}
              variants={fadeUp}
              className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-16 items-center"
            >
              <div
                className={cn(
                  "relative aspect-[5/4] overflow-hidden rounded-[28px]",
                  i % 2 === 1 ? "md:order-2 md:rounded-tl-[140px]" : "md:rounded-br-[140px]",
                )}
              >
                <Image
                  src={step.photo}
                  alt={step.alt}
                  fill
                  sizes="(min-width: 768px) 45vw, 100vw"
                  className="object-cover"
                />
              </div>
              <div className={cn("flex gap-5 md:gap-8", i % 2 === 1 && "md:order-1")}>
                <p
                  aria-hidden
                  className="font-display text-7xl md:text-8xl font-extrabold leading-[0.8] tracking-[-0.06em] text-rust-400"
                >
                  {step.n}
                </p>
                <div className="space-y-2 pt-1">
                  <Heading variant="h2" as="h3">{step.title}</Heading>
                  <p className="font-sans text-base md:text-lg text-ink-500 leading-relaxed max-w-sm">
                    {step.description}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </section>
  );
}

function FinalCta(): React.JSX.Element {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16 md:py-24">
      <div className="rounded-[32px] bg-ink-900 px-6 py-20 md:py-28">
      <motion.div
        className="max-w-2xl mx-auto text-center space-y-6"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.3 }}
        variants={stagger}
      >
        <motion.div variants={fadeUp}>
          <Heading
            variant="display"
            as="h2"
            className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-[-0.04em] text-cream-50"
          >
            Ready to find your<br />
            <span className="text-rust-400">next provider?</span>
          </Heading>
        </motion.div>
        <motion.p
          variants={fadeUp}
          className="font-sans text-base md:text-lg text-ink-300 leading-relaxed"
        >
          {isLandingOnly
            ? "We are onboarding our first providers now. Check back soon."
            : "Browse the full directory. New artists added weekly."}
        </motion.p>
        <motion.div variants={fadeUp} className="pt-2">
          <PrimaryCta onDark />
        </motion.div>
      </motion.div>
      </div>
    </section>
  );
}

function SiteFooter(): React.JSX.Element {
  const cols = [
    {
      heading: "For clients",
      links: isLandingOnly
        ? [{ label: "How it works", href: "/#how-it-works" }]
        : [
            { label: "Find a provider", href: "/explore" },
            { label: "How it works", href: "/#how-it-works" },
            { label: "Reviews", href: "/explore" },
          ],
    },
    {
      heading: "For providers",
      links: isLandingOnly
        ? [{ label: "Early access", href: "mailto:hello@porobook.com?subject=Porobook%20early%20access" }]
        : [
            { label: "Become a provider", href: "/dashboard" },
            { label: "Provider sign in", href: "/dashboard" },
            { label: "Resources", href: "/dashboard" },
          ],
    },
    {
      heading: "Company",
      links: [
        { label: "Privacy", href: "/privacy" },
        { label: "Terms", href: "/terms" },
        { label: "Contact", href: "mailto:support@porobook.app" },
      ],
    },
  ];

  return (
    <footer className="border-t border-ink-200 mt-12">
      <div className="mx-auto max-w-7xl px-6 py-16 grid grid-cols-1 md:grid-cols-4 gap-10 md:gap-8">
        <div className="space-y-4">
          <Logo />
          <p className="font-sans text-sm text-ink-500 leading-relaxed max-w-[260px]">
            Editorial-grade booking for Black beauty professionals.
          </p>
          <div className="flex items-center gap-4 pt-2">
            <Link
              href="https://instagram.com"
              aria-label="Instagram"
              className="text-ink-700 hover:text-rust-500 transition-colors"
            >
              <Instagram className="h-5 w-5" strokeWidth={1.5} />
            </Link>
            <Link
              href="https://tiktok.com"
              aria-label="TikTok"
              className={cn(
                "text-ink-700 hover:text-rust-500 transition-colors",
                "text-sm font-sans",
              )}
            >
              TikTok
            </Link>
          </div>
        </div>

        {cols.map((col) => (
          <div key={col.heading} className="space-y-4">
            <p className="text-xs font-sans uppercase tracking-wide text-ink-500">
              {col.heading}
            </p>
            <ul className="space-y-2">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="font-sans text-sm text-ink-700 hover:text-rust-500 transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-ink-200">
        <div className="mx-auto max-w-7xl px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 font-sans text-xs text-ink-500">
          <p>© {new Date().getFullYear()} PoroBook</p>
          <p>Made for the craft.</p>
        </div>
      </div>
    </footer>
  );
}
