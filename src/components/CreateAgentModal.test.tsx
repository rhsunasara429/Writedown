import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CreateAgentModal from "./CreateAgentModal";

describe("CreateAgentModal credit estimate", () => {
  it("shows the backend estimate and available balance before building", () => {
    const markup = renderToStaticMarkup(
      <CreateAgentModal
        open
        busy={false}
        error=""
        creditEstimate={{
          estimatedCredits: 57,
          minCredits: 54,
          maxCredits: 57,
        }}
        availableCredits={7_500}
        onClose={() => {}}
        onCreate={async () => {}}
      />
    );

    expect(markup).toContain("About 57 credits to build your agent");
    expect(markup).toContain("54–57 depending on the work");
    expect(markup).toContain("7,500 credits available");
    expect(markup).not.toMatch(/token|pricing/i);
  });
});
