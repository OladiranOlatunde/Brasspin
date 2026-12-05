"use client";

import { useState, type FormEvent } from "react";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { fillCopy } from "@/components/copy/fill-copy";
import { useOnline } from "@/components/hooks/use-online";
import { ChoiceCards, type ChoiceOption } from "@/components/kit/choice-cards";
import { FormField } from "@/components/kit/form-field";
import { InlineNotice } from "@/components/kit/inline-notice";
import { formatDay } from "@/components/offers/format-day";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DELIVERABLE_LIMITS } from "./deliverable-limits";
import { itemLabel, listPlatforms, platformLabel } from "./deliverable-labels";
import { validatePostForm, type PostForm as PostFormValues } from "./deliverable-rules";
import { autoApproveOn, deliverablesHref } from "./deliverable-tasks";
import type { Deliverable, PostPlatform } from "./deliverable-types";
import { DoneView, LockedView } from "./form-outcome";
import { mockLogPost } from "./mock-deliverable-api";
import { useSend } from "./use-send";

type PostFormProps = {
  dealId: string;
  startupName: string;
  deliverable: Deliverable;
  // "post": the first post; "resubmit": after a fix request; "cross": another post of the same deliverable.
  mode: "post" | "resubmit" | "cross";
};

const IDS = { link: "dv-post-link", platform: "dv-post-platform", disclosure: "dv-post-disclosure" } as const;

// US-06: paste the live post link, choose the platform and, when the offer asks, confirm the disclosure.
export function PostForm({ dealId, startupName, deliverable, mode }: PostFormProps) {
  const online = useOnline();
  const { phase, notice, send } = useSend();
  const [form, setForm] = useState<PostFormValues>({ url: "", platform: null, disclosed: false });
  const [touched, setTouched] = useState<ReadonlySet<keyof typeof IDS>>(() => new Set());
  const [submitted, setSubmitted] = useState(false);

  const backHref = deliverablesHref(dealId);
  const errors = validatePostForm(form, deliverable);
  const shown = (field: keyof typeof IDS) => (submitted || touched.has(field) ? errors[field] : undefined);
  const message = (field: keyof typeof IDS) => {
    const key = shown(field);
    return key ? copy[key] : undefined;
  };
  const touch = (field: keyof typeof IDS) => setTouched((current) => (current.has(field) ? current : new Set(current).add(field)));

  const platformOptions: readonly ChoiceOption<PostPlatform>[] = deliverable.platformsAllowed.map((value) => ({
    value,
    title: platformLabel(value),
    description: "",
  }));

  if (phase === "done") {
    return (
      <DoneView
        title={copy["dv.post.done.title"]}
        body={fillCopy(copy["dv.post.done.body"], { startup: startupName, days: DELIVERABLE_LIMITS.AUTO_APPROVE_DAYS })}
        backHref={backHref}
      />
    );
  }
  if (phase === "locked") return <LockedView backHref={backHref} />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (!online || phase === "sending") return;
    const first = (["link", "platform", "disclosure"] as const).find((field) => errors[field] !== undefined);
    if (first) {
      document.getElementById(IDS[first])?.focus();
      return;
    }
    const platform = form.platform;
    if (platform === null) return;
    await send((attempt) => mockLogPost(deliverable.n, { url: form.url.trim(), platform }, attempt));
  }

  const noteDate = mode === "resubmit" && deliverable.fixDueOn ? deliverable.fixDueOn : null;
  const approveOn = deliverable.posts[0] ? autoApproveOn(deliverable.posts[0].postedOn) : null;

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 id="dv-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
          {mode === "cross" ? copy["dv.post.cross"] : copy["dv.post.title"]}
        </h1>
        <p className="max-w-prose text-body-lg text-ink-soft">{fillCopy(copy["dv.post.sub"], { item: itemLabel(deliverable) })}</p>
      </header>

      <InlineNotice tone="info">{copy["dv.mock.notice"]}</InlineNotice>

      {mode === "resubmit" && deliverable.founderNote ? (
        <InlineNotice tone="warn">
          <p className="text-label">{fillCopy(copy["dv.fix.title"], { startup: startupName })}</p>
          <p className="mt-1 text-body">
            <span className="text-ink-muted">{copy["dv.note.label"]}: </span>
            {deliverable.founderNote}
          </p>
          {noteDate ? <p className="mt-1 text-caption">{fillCopy(copy["dv.fix.deadline"], { date: formatDay(noteDate) })}</p> : null}
        </InlineNotice>
      ) : null}

      {mode === "cross" && approveOn ? (
        <p className="text-caption text-ink-muted">{fillCopy(copy["dv.wait.post"], { startup: startupName, date: formatDay(approveOn) })}</p>
      ) : null}

      <FormField label={copy["dv.post.link"]} error={message("link")} disabled={phase === "sending"} id={IDS.link}>
        {(control) => (
          <Input
            id={control.id}
            name="postLink"
            type="url"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={copy["dv.post.link.placeholder"]}
            maxLength={DELIVERABLE_LIMITS.LINK_MAX}
            value={form.url}
            onChange={(event) => setForm((current) => ({ ...current, url: event.target.value }))}
            onBlur={() => touch("link")}
            invalid={control.invalid}
            disabled={control.disabled}
            aria-describedby={control["aria-describedby"]}
          />
        )}
      </FormField>

      <ChoiceCards
        name="platform"
        legend={copy["dv.post.platform"]}
        helper={fillCopy(copy["dv.post.platform.helper"], { list: listPlatforms(deliverable.platformsAllowed) })}
        error={message("platform")}
        options={platformOptions}
        value={form.platform}
        onChange={(platform) => setForm((current) => ({ ...current, platform }))}
        onBlur={() => touch("platform")}
        firstInputId={IDS.platform}
        disabled={phase === "sending"}
      />

      {deliverable.disclosureRequired ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={IDS.disclosure} className="flex min-h-11 cursor-pointer items-start gap-3 text-body text-ink">
            <input
              id={IDS.disclosure}
              type="checkbox"
              checked={form.disclosed}
              disabled={phase === "sending"}
              aria-invalid={shown("disclosure") ? true : undefined}
              aria-describedby={shown("disclosure") ? "dv-post-disclosure-error" : undefined}
              onChange={(event) => setForm((current) => ({ ...current, disclosed: event.target.checked }))}
              onBlur={() => touch("disclosure")}
              className="mt-1 size-5 shrink-0 accent-brand"
            />
            {copy["dv.post.disclosure"]}
          </label>
          <div aria-live="polite">
            {shown("disclosure") ? (
              <p id="dv-post-disclosure-error" className="text-caption text-disputed">
                {copy["dv.err.disclosure"]}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="pb-safe sticky bottom-0 z-10 flex flex-col gap-3 border-t border-line bg-paper py-3">
        {!online ? <InlineNotice tone="warn">{copy["dv.offline"]}</InlineNotice> : null}
        {notice ? <InlineNotice tone="error">{copy[notice]}</InlineNotice> : null}
        <Button type="submit" disabled={!online} loading={phase === "sending"} loadingLabel={copy["dv.cta.sending"]} className="w-full sm:w-auto sm:self-start">
          {mode === "cross" ? copy["dv.post.cta.cross"] : copy["dv.post.cta"]}
        </Button>
      </div>
    </form>
  );
}
