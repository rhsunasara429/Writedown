import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import TopBar from "./TopBar";

describe("TopBar credit balance", () => {
  it("shows the exact backend balance without rounding for authenticated users", () => {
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

  it("shows guest credit balance when loaded", () => {
    const markup = renderToStaticMarkup(
      <TopBar
        section="Home"
        aiReady
        darkMode={false}
        onOpenMobile={() => {}}
        onToggleTheme={() => {}}
        user={null}
        guestCredits={1_842}
      />
    );

    expect(markup).toContain("1,842");
    expect(markup).toContain("bg-lime");
  });

  it("shows loading state for guest credits while fetching", () => {
    const markup = renderToStaticMarkup(
      <TopBar
        section="Home"
        aiReady
        darkMode={false}
        onOpenMobile={() => {}}
        onToggleTheme={() => {}}
        user={null}
        guestCreditsLoading={true}
      />
    );

    expect(markup).toContain("animate-pulse");
    expect(markup).toContain("Loading your credits");
  });

  it("does not show guest credits when session is expired", () => {
    const markup = renderToStaticMarkup(
      <TopBar
        section="Home"
        aiReady
        darkMode={false}
        onOpenMobile={() => {}}
        onToggleTheme={() => {}}
        user={null}
        guestCredits={500}
        guestSessionExpired={true}
      />
    );

    expect(markup).not.toContain("500");
    expect(markup).not.toContain("bg-lime");
  });
});