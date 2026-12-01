"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView } from "framer-motion";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { useMediaQuery } from "@/lib/use-media-query";

interface HorizontalRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  amount?: number;
}

export default function HorizontalReveal({
  children,
  className,
  delay = 0,
  amount = 0.2,
}: HorizontalRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount });
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (reducedMotion) return;
    const el = ref.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    if (rect.left > window.innerWidth * 0.9 || rect.right < 0) {
      setArmed(true);
    }
  }, [reducedMotion]);

  const visible = Boolean(reducedMotion) || !armed || inView;

  return (
    <motion.div
      ref={ref}
      initial={false}
      animate={visible ? { opacity: 1, x: 0 } : { opacity: 0, x: 24 }}
      transition={
        visible
          ? {
              duration: reducedMotion ? 0 : DURATION.base,
              ease: EASE_OUT,
              delay: reducedMotion ? 0 : delay,
            }
          : { duration: 0 }
      }
      className={`h-full ${className ?? ""}`}
    >
      {children}
    </motion.div>
  );
}
