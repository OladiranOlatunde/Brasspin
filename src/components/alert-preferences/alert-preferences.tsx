"use client";

import { useState, type FormEvent } from "react";
import { ALERT_PREFERENCES_COPY as copy } from "@/components/copy/alert-preferences";
import { FormField } from "@/components/kit/form-field";
import { InlineNotice } from "@/components/kit/inline-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shell/page-header";

export function FounderAlertPreferences() {
  const [resultsEnabled, setResultsEnabled] = useState(true);
  const [saved, setSaved] = useState(false);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={copy.founderTitle} />
      <InlineNotice tone="info">{copy.sample}</InlineNotice>
      <form className="mt-5 flex flex-col gap-5" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setSaved(true); }}>
        <section className="rounded-xl border border-line bg-paper p-5" aria-labelledby="results-email-heading">
          <h2 id="results-email-heading" className="text-lg font-semibold">{copy.resultsLabel}</h2>
          <label className="mt-4 flex min-h-11 items-start gap-3 text-body">
            <input type="checkbox" checked={resultsEnabled} onChange={(event) => { setResultsEnabled(event.target.checked); setSaved(false); }} className="mt-1 size-5 shrink-0 accent-brand" />
            <span>{copy.resultsHelp}</span>
          </label>
        </section>
        <section className="rounded-xl border border-line bg-paper p-5" aria-labelledby="required-email-heading">
          <h2 id="required-email-heading" className="text-lg font-semibold">{copy.requiredTitle}</h2>
          <p className="mt-2 text-sm text-ink-muted">{copy.requiredBody}</p>
        </section>
        {saved ? <p role="status" className="text-sm">{copy.founderSaved}</p> : null}
        <Button type="submit" className="self-start">{copy.founderSave}</Button>
      </form>
    </div>
  );
}

export function CreatorAlertPreferences() {
  const [consented, setConsented] = useState(false);
  const [requested, setRequested] = useState(false);
  const [consentError, setConsentError] = useState(false);
  function requestAlerts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!consented) { setConsentError(true); return; }
    setConsentError(false);
    setRequested(true);
  }
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={copy.creatorTitle} />
      <InlineNotice tone="info">{copy.sample}</InlineNotice>
      <p className="mt-4 text-sm text-ink-muted">{copy.signedOut}</p>
      <form className="mt-5 flex flex-col gap-5" onSubmit={requestAlerts}>
        <FormField label={copy.creatorEmail} id="creator-alert-email">
          {({ id, disabled, "aria-describedby": describedBy }) => <Input id={id} type="email" name="email" autoComplete="email" required disabled={disabled} aria-describedby={describedBy} onChange={() => setRequested(false)} />}
        </FormField>
        <label className="flex min-h-11 items-start gap-3 text-body">
          <input type="checkbox" checked={consented} onChange={(event) => { setConsented(event.target.checked); setConsentError(false); }} className="mt-1 size-5 shrink-0 accent-brand" />
          <span>{copy.creatorConsent}</span>
        </label>
        {consentError ? <InlineNotice tone="error">{copy.creatorNeedsConsent}</InlineNotice> : null}
        {requested ? <p role="status" className="text-sm">{copy.creatorConfirm}</p> : null}
        <Button type="submit" className="self-start">{copy.creatorSubmit}</Button>
      </form>
    </div>
  );
}
