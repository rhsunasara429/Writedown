"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView } from "framer-motion";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { useMediaQuery } from "@/lib/use-media-query";

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Seconds to wait after the element enters the viewport. */
  delay?: number;
  /** Distance in px the content rises from. */
  y?: number;
  /** How much of the element must be visible before revealing. */
  amount?: number;
}

/**
 * A scroll reveal with a static-first fallback.
 *
 * The server renders content fully visible. Only after hydration — and only
 * when the element is safely below the fold — does it arm the hidden state.
 * That means:
 *  - JavaScript disabled → content is visible.
 *  - Reduced motion → content is visible and never animates.
 *  - No IntersectionObserver / fast scroll → content stays visible.
 */
export default function Reveal({
  children,
  className,
  delay = 0,
  y = 18,
  amount = 0.2,
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount });
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (reducedMotion) return;

    const element = ref.current;
    if (!element) return;

    // Only hide content that the visitor cannot see yet. Anything already on
    // screen stays visible, so there is no flash of missing copy.
    const rect = element.getBoundingClientRect();
    if (rect.top > window.innerHeight * 0.85) {
      setArmed(true);
    }
  }, [reducedMotion]);

  const visible = Boolean(reducedMotion) || !armed || inView;

  return (
    <motion.div
      ref={ref}
      initial={false}
      animate={visible ? { opacity: 1, y: 0 } : { opacity: 0, y }}
      transition={
        visible
          ? {
              duration: reducedMotion ? 0 : DURATION.slow,
              ease: EASE_OUT,
              delay: reducedMotion ? 0 : delay,
            }
          : { duration: 0 }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}
