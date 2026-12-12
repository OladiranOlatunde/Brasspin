import { PAYMENT_HANDSHAKE_COPY as copy } from "@/components/copy/payment-handshake";
import { fillCopy } from "@/components/copy/fill-copy";
import { SUPPORT_EMAIL } from "./support";

// The help line every money screen shows where a dispute can start: by email (founder ruling 11).
export function HelpLine() {
  const [before, after = ""] = fillCopy(copy["ph.help"], { email: "\u0000" }).split("\u0000");
  return (
    <p className="text-caption text-ink-muted">
      {before}
      <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex min-h-11 items-center text-brand underline underline-offset-2">
        {SUPPORT_EMAIL}
      </a>
      {after}
    </p>
  );
}
