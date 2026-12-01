"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";

/**
 * Applies the visitor's reduced-motion preference to every Framer Motion
 * animation on the marketing surface. Individual components still use
 * `useReducedMotion` where they need to change behaviour (not just duration).
 */
export default function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
