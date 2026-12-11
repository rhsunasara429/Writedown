import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GuestBanner from "./GuestBanner";

function render(props: Partial<Parameters<typeof GuestBanner>[0]> = {}) {
  return renderToStaticMarkup(
    <GuestBanner
      user={{ guest: true }}
      showAuth
      setShowAuth={() => {}}
      onSignUp={() => {}}
      {...props}
    />
  );
}

describe("GuestBanner (Save Studio dialog)", () => {
  it("renders the guest signup dialog when opened for a guest", () => {
    const markup = render();

    expect(markup).toContain("Guest workspace");
    expect(markup).toContain("Create your account");
    expect(markup).toContain("Create free account");
  });

  it("caps the dialog height and scrolls instead of clipping off-screen", () => {
    const markup = render();

    expect(markup).toContain("max-h-[calc(100dvh-2rem)]");
    expect(markup).toContain("overflow-y-auto");
  });

  it("renders a single card with a single close button (no nested AuthForm card)", () => {
    const markup = render();

    expect(markup.split("rounded-3xl").length - 1).toBe(1);
    expect(markup.split('aria-label="Close"').length - 1).toBe(1);
  });

  it("renders nothing when the dialog is closed", () => {
    expect(render({ showAuth: false })).toBe("");
  });

  it("renders nothing for signed-in users", () => {
    expect(render({ user: { guest: false } })).toBe("");
  });

  it("shows the credit shortfall notice when a task needs more credits", () => {
    const markup = render({ currentCredits: 100, requiredCredits: 250 });

    expect(markup).toContain("Not enough credits for this task");
    expect(markup).toContain("needs about 250 credits");
  });
});
