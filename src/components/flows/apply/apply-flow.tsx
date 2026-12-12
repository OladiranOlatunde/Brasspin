"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useOnline } from "@/components/hooks/use-online";
import type { OfferView } from "@/components/offers/offer-types";
import { ApplyClosed } from "./apply-closed";
import { ApplyExisting } from "./apply-existing";
import { INITIAL_APPLY_DRAFT, PLATFORMS, type ApplyDraft, type ApplyField } from "./apply-draft";
import { ApplyForm, APPLY_FIELD_IDS, type ApplyNotice } from "./apply-form";
import { ApplySent } from "./apply-sent";
import { firstInvalidApplyField, validateApplication, type ApplyContext, type ApplyErrors } from "./apply-validation";
import { mockSubmitApplication, SAMPLE_CONTEXT, type ExistingApplication } from "./mock-applications";

type ApplyFlowProps = {
  offer: OfferView;
  similar: readonly OfferView[];
  context?: ApplyContext;
  boardOpen: boolean;
};

type Phase =
  | { name: "form" }
  | { name: "submitting" }
  | { name: "sent" }
  | { name: "closed" }
  | { name: "duplicate"; existing: ExistingApplication };

// US-04 against sample data. The one write goes through mock-applications until the /api/v1 endpoint is wired.
export function ApplyFlow({ offer, similar, context = SAMPLE_CONTEXT, boardOpen }: ApplyFlowProps) {
  const online = useOnline();
  const [draft, setDraft] = useState<ApplyDraft>(INITIAL_APPLY_DRAFT);
  const [touched, setTouched] = useState<ReadonlySet<ApplyField>>(() => new Set());
  const [submitted, setSubmitted] = useState(false);
  const [phase, setPhase] = useState<Phase>({ name: "form" });
  const [notice, setNotice] = useState<ApplyNotice | null>(null);
  const attempts = useRef(0);
  const previous = useRef(phase.name);
  const applyContext = useMemo(
    () => ({
      ...context,
      allowedPlatforms: offer.platforms ?? PLATFORMS,
      angleCount: offer.angleCards?.length ?? 0,
    }),
    [context, offer],
  );

  const errors = useMemo(() => validateApplication(draft, applyContext), [draft, applyContext]);
  const visible: ApplyErrors = Object.fromEntries(
    Object.entries(errors).filter(([field]) => submitted || touched.has(field as ApplyField)),
  );

  // Move focus to the new heading when the screen swaps, so a screen reader hears the change.
  useEffect(() => {
    const swapped = previous.current !== phase.name;
    previous.current = phase.name;
    if (swapped && phase.name !== "submitting" && phase.name !== "form") {
      document.getElementById("apply-heading")?.focus();
      window.scrollTo(0, 0);
    }
  }, [phase]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase.name === "submitting") return;
    setSubmitted(true);
    if (!online) return;
    const first = firstInvalidApplyField(errors);
    if (first !== null) {
      document.getElementById(APPLY_FIELD_IDS[first])?.focus();
      return;
    }
    setNotice(null);
    attempts.current += 1;
    setPhase({ name: "submitting" });
    try {
      const result = await mockSubmitApplication(offer.slug, draft, applyContext, attempts.current);
      if (result.ok) setPhase({ name: "sent" });
      else if (result.reason === "duplicate") setPhase({ name: "duplicate", existing: result.existing });
      else if (result.reason === "closed") setPhase({ name: "closed" });
      else {
        setNotice({ tone: "error", key: result.reason === "invalid" ? "ap.err.invalid" : "ap.err.server" });
        setPhase({ name: "form" });
      }
    } catch {
      setNotice({ tone: "error", key: "ap.err.network" });
      setPhase({ name: "form" });
    }
  }

  if (phase.name === "sent") return <ApplySent startupName={offer.startupName} boardOpen={boardOpen} />;
  if (phase.name === "duplicate") return <ApplyExisting startupName={offer.startupName} existing={phase.existing} />;
  if (phase.name === "closed") {
    return <ApplyClosed reason="closed-while-writing" similar={similar} keptText={draft.pitch.trim()} boardOpen={boardOpen} />;
  }

  return (
    <ApplyForm
      offer={offer}
      draft={draft}
      errors={visible}
      firstApplication={applyContext.firstApplication}
      onChange={(patch) => setDraft((current) => ({ ...current, ...patch }))}
      onBlur={(field) => setTouched((current) => (current.has(field) ? current : new Set(current).add(field)))}
      onSubmit={handleSubmit}
      submitting={phase.name === "submitting"}
      online={online}
      notice={notice}
    />
  );
}
