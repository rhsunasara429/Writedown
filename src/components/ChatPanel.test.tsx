import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ActiveAgentCreditEstimate } from "@/lib/credit-types";
import type { Agent } from "@/lib/types";
import ChatPanel from "./ChatPanel";

const agent: Agent = {
  id: "agent-1",
  name: "Study Coach",
  emoji: "🎓",
  tagline: "Explains concepts clearly",
  instructions: "Explain the student's material clearly and check their understanding.",
  skills: ["chat"],
  theme: "midnight",
  createdAt: 1,
};

const creditEstimate: ActiveAgentCreditEstimate = {
  agentId: agent.id,
  agentKey: "study_coach",
  agentLabel: agent.name,
  taskLabel: "Study Coach",
  estimatedCredits: 67,
  minCredits: 36,
  maxCredits: 90,
  tasksRemaining: {
    label: "Study Coach",
    unit: "sessions",
    remaining: 115,
  },
};

describe("ChatPanel credit estimate", () => {
  it("shows the backend estimate before a task is sent", () => {
    const markup = renderToStaticMarkup(
      <ChatPanel
        agent={agent}
        messages={[]}
        uploads={[]}
        sending={false}
        uploading={false}
        creditEstimate={creditEstimate}
        onSend={async () => {}}
        onUpload={async () => {}}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    );

    expect(markup).toContain("About 67 credits for this task");
    expect(markup).toContain("36–90 depending on the work");
    expect(markup).toContain("~115 sessions left");
    expect(markup).not.toMatch(/token|pricing/i);
  });
});
