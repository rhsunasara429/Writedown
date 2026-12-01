import { ChevronDownIcon } from "@/components/Icons";
import { FAQ_ITEMS } from "@/lib/faq";

/**
 * Native `<details>` accordion: it works without JavaScript, exposes the
 * correct expanded/collapsed state to assistive tech, and supports exclusive
 * opening via the `name` attribute.
 */
export default function FAQ() {
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      {FAQ_ITEMS.map((item) => (
        <details
          key={item.id}
          name="faq"
          className="group rounded-xl border border-night-line/50 bg-night-soft/40 open:bg-night-soft/60"
        >
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-4 text-left text-sm font-medium text-soft-white outline-none transition-colors hover:bg-night-line/30 focus-visible:ring-2 focus-visible:ring-accent-lime focus-visible:ring-offset-2 focus-visible:ring-offset-night-soft [&::-webkit-details-marker]:hidden">
            <span>{item.question}</span>
            <ChevronDownIcon
              className="faq-chevron h-4 w-4 shrink-0 transition-transform duration-200 ease-out group-open:rotate-180 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </summary>

          <div className="border-t border-night-line/40 px-4 pb-4 pt-3 text-sm leading-relaxed text-night-muted">
            <p>{item.answer}</p>
          </div>
        </details>
      ))}
    </div>
  );
}
