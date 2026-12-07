"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { PRICING_COPY as copy } from "@/components/copy/pricing";
import { fillCopy } from "@/components/copy/fill-copy";
import { useOnline } from "@/components/hooks/use-online";
import { AlertTriangleIcon } from "@/components/icons/alert-triangle-icon";
import { InlineNotice } from "@/components/kit/inline-notice";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND } from "@/config/brand";
import { PassCard } from "./pass-card";
import { canContinue, isSafeCheckoutUrl } from "./pricing-model";
import { createCheckoutStarter } from "./pass-api";
import type { PassKind, PricingView as View, StartCheckout } from "./pricing-types";

type PricingViewProps = { view: View; startCheckout?: StartCheckout };

const FAILURE_COPY = {
  not_open: copy["pricing.err.not_open"],
  sign_in: copy["pricing.err.sign_in"],
  already_open: copy["pricing.err.already_open"],
  sold_out: copy["pricing.err.sold_out"],
  price_changed: copy["pricing.err.price_changed"],
  error: copy["pricing.err.generic"],
} as const;

const link = "inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2";

function Heading({ lead = true }: { lead?: boolean }) {
  return (
    <header className="flex flex-col gap-2">
      <h1 id="pricing-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink md:text-display">
        {copy["pricing.title"]}
      </h1>
      {lead ? <p className="max-w-prose text-body-lg text-ink-soft">{copy["pricing.lead"]}</p> : null}
    </header>
  );
}

// S: /pricing (Designer PR 119 sections 3 and 4). Two equal passes, neither chosen for you, no timers, no limits claimed beyond
// the server's figures. The buy button exists only in the two open states.
export function PricingView({ view, startCheckout }: PricingViewProps) {
  const online = useOnline();
  const router = useRouter();
  const group = useId();
  const firstInputId = `${group}-first`;
  const [selected, setSelected] = useState<PassKind | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [opening, setOpening] = useState(false);
  const [failure, setFailure] = useState<keyof typeof FAILURE_COPY | null>(null);
  const attempts = useRef(0);
  // The real checkout call is made in the browser with its own idempotency keys. A review page passes a stub instead.
  const [defaultStart] = useState(() => createCheckoutStarter());
  const start = startCheckout ?? defaultStart;

  switch (view.state) {
    case "loading":
      return (
        <div aria-busy="true" className="flex flex-col gap-6">
          <Heading lead={false} />
          <p role="status" className="text-body text-ink-soft">{copy["pricing.loading"]}</p>
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-56" />
            <Skeleton className="h-56" />
          </div>
        </div>
      );
    case "availability_unknown":
      return (
        <div className="flex flex-col items-start gap-4">
          <Heading lead={false} />
          <InlineNotice tone="warn">{copy["pricing.unknown"]}</InlineNotice>
          <Button variant="secondary" onClick={() => router.refresh()}>{copy["pricing.unknown.action"]}</Button>
        </div>
      );
    case "error":
      return (
        <div className="flex flex-col items-start gap-4">
          <Heading lead={false} />
          <InlineNotice tone="error">{copy["pricing.error"]}</InlineNotice>
          <Button variant="secondary" onClick={() => router.refresh()}>{copy["pricing.error.action"]}</Button>
        </div>
      );
    case "denied":
      return (
        <div className="flex flex-col items-start gap-4">
          <Heading lead={false} />
          <p className="max-w-prose text-body text-ink-soft">{copy["pricing.denied"]}</p>
          <Link href="/sign-in" className={buttonStyles()}>{copy["pricing.denied.action"]}</Link>
        </div>
      );
    case "owned":
      return (
        <div className="flex flex-col items-start gap-4">
          <Heading lead={false} />
          <InlineNotice tone="success">{fillCopy(copy["pricing.owned"], { pass_name: view.passName, remaining: view.remaining })}</InlineNotice>
          <Link href="/founder/offers" className={buttonStyles()}>{copy["pricing.owned.action"]}</Link>
        </div>
      );
    case "pilot":
    case "ready":
    case "annual_sold_out":
      break;
  }

  const open = view.state === "ready" || view.state === "annual_sold_out";
  const soldOut = view.state === "annual_sold_out";
  const noneChosen = attempted && selected === null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (opening || !online) return;
    setAttempted(true);
    if (!canContinue(selected, view.state) || selected === null) {
      document.getElementById(firstInputId)?.focus();
      return;
    }
    setFailure(null);
    attempts.current += 1;
    setOpening(true);
    try {
      const result = await start(selected);
      if (result.ok && isSafeCheckoutUrl(result.url)) {
        window.location.assign(result.url);
        return;
      }
      setFailure(result.ok ? "error" : result.reason);
    } catch {
      setFailure("error");
    }
    setOpening(false);
  }

  const cards = view.options.map((option, index) => {
    const annualGone = soldOut && option.kind === "founding_annual";
    return (
      <PassCard
        key={option.kind}
        option={option}
        maxActiveDealsPerOffer={view.maxActiveDealsPerOffer}
        founderSeats={view.founderSeats}
        idPrefix={`${group}-${option.kind}`}
        choice={
          open
            ? {
                name: "pass",
                checked: selected === option.kind,
                disabled: annualGone,
                reason: annualGone ? copy["pricing.sold_out"] : undefined,
                onSelect: () => setSelected(option.kind),
                inputId: index === 0 ? firstInputId : undefined,
                invalid: noneChosen,
              }
            : undefined
        }
      />
    );
  });

  if (!open) {
    return (
      <div className="flex flex-col gap-6">
        <Heading />
        <InlineNotice tone="info">{copy["pricing.pilot"]}</InlineNotice>
        <div className="grid gap-4 md:grid-cols-2">{cards}</div>
        <p className="max-w-prose text-body text-ink-soft">{copy["pricing.separate"]}</p>
        <Link href="/" className={`${link} self-start`}>{copy["pricing.pilot.back"]}</Link>
      </div>
    );
  }

  const policy = view.policy;
  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
      <Heading />
      {!online ? <InlineNotice tone="warn">{copy["pricing.offline"]}</InlineNotice> : null}
      <fieldset aria-describedby={noneChosen ? `${group}-error` : undefined} className="flex flex-col gap-3">
        <legend className="mb-2 text-label text-ink">{copy["pricing.legend"]}</legend>
        <div aria-live="polite">
          {noneChosen ? (
            <p id={`${group}-error`} className="flex items-start gap-1 text-caption text-disputed">
              <span className="mt-px shrink-0"><AlertTriangleIcon size={16} /></span>
              {copy["pricing.err.none"]}
            </p>
          ) : null}
        </div>
        <div className="grid gap-4 md:grid-cols-2">{cards}</div>
      </fieldset>
      <div className="flex max-w-prose flex-col gap-2 text-caption text-ink-muted">
        <p>{fillCopy(copy["pricing.disclosure"], { brand: BRAND.name })}</p>
        <p>
          {fillCopy(copy["pricing.seller"], { seller: policy.sellerName })}{" "}
          <a href={policy.refundHref} className="text-brand underline underline-offset-2">{copy["pricing.refund"]}</a>
        </p>
        <p>{copy["pricing.tax"]}</p>
      </div>
      {failure ? (
        <InlineNotice
          tone="error"
          action={failure === "sign_in" ? <Link href="/sign-in?returnTo=/pricing" className={link}>{copy["pricing.err.sign_in.action"]}</Link> : undefined}
        >
          {FAILURE_COPY[failure]}
        </InlineNotice>
      ) : null}
      <Button type="submit" loading={opening} loadingLabel={copy["pricing.cta.loading"]} disabled={!online} className="self-start">
        {copy["pricing.cta"]}
      </Button>
    </form>
  );
}
