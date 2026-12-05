"use client";

import { useState, type FormEvent } from "react";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { fillCopy } from "@/components/copy/fill-copy";
import { useOnline } from "@/components/hooks/use-online";
import { FormField } from "@/components/kit/form-field";
import { InlineNotice } from "@/components/kit/inline-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DELIVERABLE_LIMITS } from "./deliverable-limits";
import { itemLabel } from "./deliverable-labels";
import { validateDraftLink } from "./deliverable-rules";
import { deliverablesHref } from "./deliverable-tasks";
import type { Deliverable } from "./deliverable-types";
import { DoneView, LockedView } from "./form-outcome";
import { mockSubmitDraft } from "./mock-deliverable-api";
import { useSend } from "./use-send";

type DraftFormProps = { dealId: string; startupName: string; deliverable: Deliverable };

const FIELD_ID = "dv-draft-link";

// US-06: paste a private draft link. The founder is told and can approve or ask for changes.
export function DraftForm({ dealId, startupName, deliverable }: DraftFormProps) {
  const online = useOnline();
  const { phase, notice, send } = useSend();
  const [link, setLink] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const backHref = deliverablesHref(dealId);
  const errors = validateDraftLink(link);
  const shown = submitted || touched ? errors : {};

  if (phase === "done") {
    return <DoneView title={copy["dv.draft.done.title"]} body={fillCopy(copy["dv.draft.done.body"], { startup: startupName })} backHref={backHref} />;
  }
  if (phase === "locked") return <LockedView backHref={backHref} />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (!online || phase === "sending") return;
    if (errors.link) {
      document.getElementById(FIELD_ID)?.focus();
      return;
    }
    await send((attempt) => mockSubmitDraft(deliverable.n, link.trim(), attempt));
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 id="dv-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
          {copy["dv.draft.title"]}
        </h1>
        <p className="max-w-prose text-body-lg text-ink-soft">{fillCopy(copy["dv.draft.sub"], { item: itemLabel(deliverable) })}</p>
      </header>
      <InlineNotice tone="info">{copy["dv.mock.notice"]}</InlineNotice>
      {deliverable.state === "changes_requested" && deliverable.founderNote ? (
        <InlineNotice tone="warn">
          <p className="text-label">{fillCopy(copy["dv.changes.title"], { startup: startupName })}</p>
          <p className="mt-1 text-body">
            <span className="text-ink-muted">{copy["dv.note.label"]}: </span>
            {deliverable.founderNote}
          </p>
        </InlineNotice>
      ) : null}
      <FormField
        label={copy["dv.draft.label"]}
        helper={copy["dv.draft.helper"]}
        error={shown.link ? copy[shown.link] : undefined}
        disabled={phase === "sending"}
        id={FIELD_ID}
      >
        {(control) => (
          <Input
            id={control.id}
            name="draftLink"
            type="url"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={DELIVERABLE_LIMITS.LINK_MAX}
            value={link}
            onChange={(event) => setLink(event.target.value)}
            onBlur={() => setTouched(true)}
            invalid={control.invalid}
            disabled={control.disabled}
            aria-describedby={control["aria-describedby"]}
          />
        )}
      </FormField>
      <div className="pb-safe sticky bottom-0 z-10 flex flex-col gap-3 border-t border-line bg-paper py-3">
        {!online ? <InlineNotice tone="warn">{copy["dv.offline"]}</InlineNotice> : null}
        {notice ? <InlineNotice tone="error">{copy[notice]}</InlineNotice> : null}
        <Button type="submit" disabled={!online} loading={phase === "sending"} loadingLabel={copy["dv.cta.sending"]} className="w-full sm:w-auto sm:self-start">
          {copy["dv.draft.cta"]}
        </Button>
      </div>
    </form>
  );
}
