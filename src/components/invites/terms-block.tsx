import type { ReactNode } from "react";
import { INVITES_COPY as copy } from "@/components/copy/invites";
import { fillCopy } from "@/components/copy/fill-copy";
import { Money } from "@/components/kit/money";
import { MoneyText } from "@/components/pricing/money-text";
import { termsBonusLines, type BonusLine, type DeliverableKind } from "./invite-terms";
import type { Terms } from "./invite-types";

// Everything the block prints, as the strings and numbers it prints. The two screens that show it (the creator's
// invite and the founder's preview) each have a small adapter in invite-terms.ts that fills this from their own data.
export type TermsBlockData = {
  terms: Terms;
  deliverables: readonly { what: string; due: string }[];
  rights: readonly string[];
  payment: string;
  deliverableType?: DeliverableKind; // only the founder's preview knows it; absent, the bonus lines come from the terms alone
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-line py-3 last:border-b-0 sm:flex-row sm:gap-4">
      <dt className="text-label text-ink-muted sm:w-40 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 text-body text-ink">{children}</dd>
    </div>
  );
}

export function lineText(line: BonusLine): ReactNode {
  switch (line.kind) {
    case "none":
      return copy["invite.terms.bonus.none"];
    case "ugc":
      return copy["invite.terms.ugc"];
    case "views_gate":
      return fillCopy(copy["invite.terms.views.gate"], { gate: line.views.toLocaleString("en-US") });
    case "views_mode_best":
      return copy["invite.terms.views.best"];
    case "views_mode_each":
      return copy["invite.terms.views.each"];
    case "views_tier":
      return <MoneyText template={copy["invite.terms.views.tier"]} moneys={{ amount: line.cents }} values={{ threshold: line.thresholdViews.toLocaleString("en-US") }} />;
    case "conversions":
      return (
        <MoneyText
          template={copy["invite.terms.conversions"]}
          moneys={{ amount: line.cents }}
          values={{ event: copy[`invite.terms.event.${line.event}`], max: line.max }}
        />
      );
    case "customer_tier":
      return <MoneyText template={copy["invite.terms.tier.customers"]} moneys={{ amount: line.cents }} values={{ threshold: line.threshold }} />;
    case "revenue_tier":
      return <MoneyText template={copy["invite.terms.tier.revenue"]} moneys={{ threshold: line.thresholdCents, amount: line.cents }} />;
    case "verified_only":
      return copy["invite.terms.verified"];
    case "bonus_cap":
      return <MoneyText template={copy["invite.terms.bonus.cap"]} moneys={{ cap: line.cents }} />;
  }
}

// All frozen terms, in the open: nothing sits behind an accordion or a tooltip (Designer PR 119 section 5). Every amount is the
// snapshot's own; the screen restates it and never works one out.
export function TermsBlock({ terms, deliverables, rights, payment, deliverableType }: TermsBlockData) {
  const lines = termsBonusLines(terms, deliverableType);
  return (
    <dl>
      <Row label={copy["invite.terms.base"]}>
        <Money cents={terms.baseCents} size="lg" />
      </Row>
      <Row label={copy["invite.terms.cap"]}>
        <Money cents={terms.totalCapCents} size="lg" />
      </Row>
      <Row label={copy["invite.terms.make"]}>
        <ul className="flex flex-col gap-1">
          {deliverables.map((row, index) => (
            <li key={`${index}-${row.what}`}>{row.what}</li>
          ))}
        </ul>
      </Row>
      <Row label={copy["invite.terms.due"]}>
        <ul className="flex flex-col gap-1">
          {deliverables.map((row, index) => (
            <li key={`${index}-${row.due}`}>{row.due}</li>
          ))}
        </ul>
      </Row>
      <Row label={copy["invite.terms.rights"]}>
        <ul className="flex flex-col gap-1">
          {rights.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Row>
      <Row label={copy["invite.terms.payment"]}>{payment}</Row>
      <Row label={copy["invite.terms.bonus"]}>
        <ul className="flex flex-col gap-1">
          {lines.map((line, index) => (
            <li key={`${line.kind}-${index}`}>{lineText(line)}</li>
          ))}
        </ul>
      </Row>
    </dl>
  );
}
