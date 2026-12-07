import { Fragment, type ReactNode } from "react";
import { Money } from "@/components/kit/money";

// Fills a copy template so every amount is a <Money> (two decimals, tabular) and every other placeholder is plain text.
// `moneys` maps a placeholder to integer cents; `values` maps the rest. A placeholder with no value is left as written.
export function MoneyText({
  template,
  moneys = {},
  values = {},
}: {
  template: string;
  moneys?: Record<string, number>;
  values?: Record<string, string | number>;
}): ReactNode {
  const parts = template.split(/(\{[a-zA-Z0-9_]+\})/);
  return parts.map((part, index) => {
    const key = /^\{([a-zA-Z0-9_]+)\}$/.exec(part)?.[1];
    if (key === undefined) return <Fragment key={index}>{part}</Fragment>;
    const cents = moneys[key];
    if (cents !== undefined) return <Money key={index} cents={cents} />;
    const value = values[key];
    return <Fragment key={index}>{value === undefined ? part : String(value)}</Fragment>;
  });
}
