export interface FAQItem {
  id: string
  question: string
  answer: string
}

export const FAQ_ITEMS: readonly FAQItem[] = [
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
] as const