import React from "react";
import { prisma } from "@/lib/db";
import { pageThemeStyle } from "@/lib/page-themes";

/**
 * Applies the provider's page theme to every public page under their slug
 * (profile, booking, manage, pay, tip, reviews, confirmation).
 */
export default async function ProviderPublicLayout({
  children,
  params,
}: {
  children: any;
  params: Promise<{ slug: string }>;
}): Promise<React.JSX.Element> {
  const { slug } = await params;
  const provider = await prisma.provider.findUnique({
    where: { slug },
    select: { pageTheme: true },
  });
  return (
    <div data-page-theme={provider?.pageTheme ?? "classic"} style={pageThemeStyle(provider?.pageTheme)}>
      {children}
    </div>
  );
}
