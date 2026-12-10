"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

type ButtonVariant = "primary" | "secondary" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: cn(
    "bg-rust-500 text-cream-50 border border-rust-500",
    "hover:bg-rust-600 hover:border-rust-600",
  ),
  secondary: cn(
    "bg-cream-50 text-ink-900 border border-ink-900",
    "hover:bg-ink-900 hover:text-cream-50",
  ),
  ghost: cn(
    "bg-transparent text-ink-900 border border-transparent",
    "hover:bg-cream-100",
  ),
};

// Labels are uppercase in the wide face, which reads a size larger than
// sentence case, so each step is one size down from the old pill buttons.
const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-[11px]",
  md: "h-12 px-6 text-xs",
  lg: "h-14 px-8 text-sm",
};

export type ButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  ref?: React.Ref<HTMLButtonElement>;
} & React.ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ref,
  ...rest
}: ButtonProps): React.JSX.Element {
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-wide uppercase tracking-[0.03em]",
        "rounded-button transition-all duration-200",
        "hover:-translate-y-px",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50",
        "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
