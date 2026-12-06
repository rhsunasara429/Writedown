import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import TopBar from "./TopBar";

describe("TopBar credit balance", () => {
  it("shows the exact backend balance without rounding", () => {
    const markup = renderToStaticMarkup(
      <TopBar
        section="Home"
        aiReady
        darkMode={false}
        onOpenMobile={() => {}}
        onToggleTheme={() => {}}
        user={{ guest: false }}
        credits={7_433}
        onOpenCredits={() => {}}
      />
    );

    expect(markup).toContain("7,433");
    expect(markup).not.toContain("7,450");
    expect(markup).toContain("You have 7433 credits remaining");
  });
});
