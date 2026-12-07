import { Fragment, type ReactNode } from "react";
import { Money } from "@/components/kit/money";
import { fillCopy } from "@/components/copy/fill-copy";

// Fills a copy template that has one money placeholder, so the amount is always a <Money> (two decimals, tabular).
export function MoneyText({
  template,
  moneyKey,
  cents,
  values = {},
}: {
  template: string;
  moneyKey: string;
  cents: number;
  values?: Record<string, string | number>;
}): ReactNode {
  const token = `{${moneyKey}}`;
  const parts = template.split(token);
  return parts.map((part, index) => (
    <Fragment key={index}>
      {fillCopy(part, values)}
      {index < parts.length - 1 ? <Money cents={cents} /> : null}
    </Fragment>
  ));
}
