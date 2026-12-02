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
      "Yes — WriteDown is completely free for students. There is no subscription fee, no credit card, and no trial timer. Fair use applies so the studio stays fast for everyone, and we may introduce paid plans after beta.",
  },
  {
    id: "key",
    question: "Do I need an API key or credit card?",
    answer:
      "No. AI is included through the studio, so there is no API key to set up and no credit card to sign up. Power users can optionally connect their own Gemini key in settings for extra capacity.",
  },
  {
    id: "skills",
    question: "Which skills can I build agents with?",
    answer:
      "Four: PPT Builder, Report Builder, Study Assistant, and Research Assistant. You pick a skill when you describe the agent you want, and you can change the skills on any agent afterwards.",
  },
  {
    id: "output",
    question: "What can my agents work from, and what do I get back?",
    answer:
      "Upload PDF, Word (DOCX), text, or Markdown files and your agents work from that material. You get finished work back: slide decks as PPTX, reports as DOCX, and researched answers with sources you can cite.",
  },
  {
    id: "agents",
    question: "How are agents different from a chatbot?",
    answer:
      "A chatbot gives you a blank box and text replies. A WriteDown agent is built around a skill and your own instructions, so you can hand it the same kind of task again and get a consistent, ready-to-use output.",
  },
  {
    id: "private",
    question: "Is my work private?",
    answer:
      "Your workspace is private to your account and you can export your data at any time. Uploaded material is processed by AI to produce the work you request; we do not sell your files or your work.",
  },
] as const
