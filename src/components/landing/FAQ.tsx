"use client";

import { useCallback, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronDownIcon } from "@/components/Icons";

interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

const ITEMS: FAQItem[] = [
  {
    id: "free",
    question: "Is Writedown really free?",
    answer:
      "Yes — while Writedown is in beta, the core studio is free. One plan, everything included, no credit card and no trial timer. Fair use applies so the studio stays fast for everyone, and we may introduce paid plans after beta.",
  },
  {
    id: "key",
    question: "Do I need an API key or credit card?",
    answer:
      "No. AI is included through the studio, so there is no API key to set up and no credit card to sign up. Power users can optionally connect their own Gemini key in settings for extra capacity.",
  },
  {
    id: "uploads",
    question: "What can I upload?",
    answer:
      "PDF, Word (DOCX), plain text, and Markdown files. Upload your lecture notes, readings, or drafts and let agents work from your material.",
  },
  {
    id: "output",
    question: "What do I get back?",
    answer:
      "Finished work you can download: slide decks as PPTX, reports as DOCX, and researched answers with sources you can cite — built by agents from your uploaded files.",
  },
  {
    id: "agents",
    question: "How are agents different from a chatbot?",
    answer:
      "A chatbot gives you a blank box and text replies. Writedown agents run in a persistent workspace: they read your files, build decks and reports, and keep your history, files, and agents in one place.",
  },
  {
    id: "private",
    question: "Is my work private?",
    answer:
      "Your workspace is private to your account and you can export your data at any time. Uploaded material is processed by AI to produce the work you request; we do not sell your files or your work.",
  },
  {
    id: "phone",
    question: "Does it work on my phone?",
    answer:
      "Yes — Writedown is mobile-responsive, so you can read, review, and export work on your phone. Building agents and editing decks is easiest on a desktop.",
  },
  {
    id: "catch",
    question: "What is the catch — fair use?",
    answer:
      "No catch while in beta: it is free, with no API key and no credit card. Fair use limits keep the studio responsive for everyone, and heavy automated use may be rate limited.",
  },
] as const;

export default function FAQ() {
  const reducedMotion = useReducedMotion();
  const [openId, setOpenId] = useState<string | null>(null);

  const toggle = useCallback(
    (id: string) =>
      setOpenId((current) => (current === id ? null : id)),
    [],
  );

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      {ITEMS.map((item) => {
        const buttonId = `faq-button-${item.id}`;
        const panelId = `faq-panel-${item.id}`;
        const open = openId === item.id;

        return (
          <article
            key={item.id}
            className="rounded-xl border border-night-line/50 bg-night-soft/40"
          >
            <div className="flex items-center justify-between">
              <button
                id={buttonId}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
                className="w-full flex items-center justify-between gap-3 px-4 py-4 text-left text-sm font-medium text-soft-white outline-none transition-colors hover:bg-night-line/30 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night-soft"
              >
                <span>{item.question}</span>
                <ChevronDownIcon
                  className={`h-4 w-4 shrink-0 transition-transform duration-200 ease-out ${
                    open ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>

            <motion.div
              id={panelId}
              initial={false}
              animate={{
                maxHeight: open ? 700 : 0,
                opacity: open ? 1 : 0,
              }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { duration: 0.3, ease: [0.16, 1, 0.3, 1] }
              }
              className="overflow-hidden border-t border-night-line/40 px-4 pb-4 text-sm leading-relaxed text-night-muted"
            >
              <p>{item.answer}</p>
            </motion.div>
          </article>
        );
      })}
    </div>
  );
}
