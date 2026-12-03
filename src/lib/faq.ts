export interface FAQItem {
  id: string
  question: string
  answer: string
}

export const FAQ_ITEMS: readonly FAQItem[] = [
  {
    id: "what",
    question: "What is Writedown?",
    answer:
      "Writedown is an academic agent builder. You choose a skill, add your standing instructions and files, and get a reusable agent that handles presentations, reports, study, and research tasks.",
  },
  {
    id: "chatbot",
    question: "How are agents different from a chatbot?",
    answer:
      "A chatbot starts blank. An agent keeps your instructions and files, so the next task starts closer to done.",
  },
  {
    id: "create",
    question: "How do I create my own agent?",
    answer:
      "Open the studio, describe the agent you need, and Writedown gives it a name, instructions, and the right skills. You can edit everything later.",
  },
  {
    id: "skills",
    question: "What skills are available?",
    answer:
      "Four: PPT Builder, Report Builder, Study Assistant, and Research Assistant. You pick a skill when you describe the agent you want, and you can change skills on any agent afterwards.",
  },
  {
    id: "customize",
    question: "Can I customize my agents?",
    answer:
      "Yes. Every agent has standing instructions you write, files you attach, and skills you choose. You can update any of these at any time.",
  },
  {
    id: "multiple",
    question: "Can I create multiple agents?",
    answer:
      "Yes. Your workspace holds as many agents as you need — one for presentations, one for lab reports, one for research, and so on.",
  },
  {
    id: "free",
    question: "Is Writedown free?",
    answer:
      "Yes — completely free during beta. There is no subscription, no credit card, and no trial timer. If we introduce paid plans after beta, we'll announce them in advance.",
  },
  {
    id: "after-beta",
    question: "What happens after beta?",
    answer:
      "We'll announce any paid plans before beta ends. Your downloads and data export stay available, and nothing changes without notice.",
  },
  {
    id: "key",
    question: "Do I need my own API key?",
    answer:
      "No. AI is included through the studio, so there is no API key to set up and no credit card to sign up. Power users can optionally connect their own Gemini key in settings for extra capacity.",
  },
  {
    id: "output",
    question: "What can my agents work from, and what do I get back?",
    answer:
      "Upload PDF, DOCX, TXT, or Markdown files and your agents work from that material. Get PPTX decks with speaker notes, DOCX reports, chat explanations, and research summaries with links to the sources used.",
  },
  {
    id: "private",
    question: "Is my work private?",
    answer:
      "If you sign in, your workspace is tied to your account. If you use guest mode, your work stays with this browser/device — sign in to keep it private and portable. You can export your data as JSON. Uploaded material is processed by AI to produce your work; we don't sell your files.",
  },
  {
    id: "graded",
    question: "Can I use outputs for graded work?",
    answer:
      "Use agents to draft, study, and organize. Review and edit everything, and follow your institution's rules.",
  },
] as const