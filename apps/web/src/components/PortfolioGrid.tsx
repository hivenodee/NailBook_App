"use client";

import * as React from "react";
import Image from "next/image";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/cn";

export type PortfolioAsset = {
  id: string;
  type: "PHOTO" | "VIDEO";
  url: string;
  thumbnailUrl: string | null;
};

const containerVariants: Variants = {
  hidden: {},
  // 50ms stagger per SKILL — discovery feed cadence
  visible: { transition: { staggerChildren: 0.05 } },
};

const tileVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: "easeOut" },
  },
};

export function PortfolioGrid({
  assets,
}: {
  assets: PortfolioAsset[];
}): React.JSX.Element {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3"
      initial={reduce ? false : "hidden"}
      animate={reduce ? undefined : "visible"}
      variants={containerVariants}
    >
      {assets.map((asset) => (
        // Uniform tall tiles: hair and nail work is shot portrait, and equal
        // tiles keep faces from being cropped by a feature layout.
        <motion.div
          key={asset.id}
          variants={tileVariants}
          className={cn(
            "group relative aspect-[5/7] overflow-hidden rounded-[20px] bg-cream-100",
          )}
        >
          {asset.type === "PHOTO" ? (
            <Image
              src={asset.thumbnailUrl ?? asset.url}
              alt="Portfolio work"
              fill
              sizes="(min-width: 768px) 240px, 50vw"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <video
              src={asset.url}
              muted
              playsInline
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
        </motion.div>
      ))}
    </motion.div>
  );
}
