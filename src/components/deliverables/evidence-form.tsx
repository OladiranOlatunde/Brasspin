"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { DELIVERABLES_COPY as copy, type DeliverablesCopyKey } from "@/components/copy/deliverables";
import { fillCopy } from "@/components/copy/fill-copy";
import { useOnline } from "@/components/hooks/use-online";
import { FormField } from "@/components/kit/form-field";
import { InlineNotice } from "@/components/kit/inline-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DELIVERABLE_LIMITS } from "./deliverable-limits";
import { deliverablesHref } from "./deliverable-tasks";
import type { Deliverable } from "./deliverable-types";
import { EvidenceLabel } from "./evidence-label";
import { checkFiles, parseViews, type FileProblem } from "./evidence-rules";
import { DoneView, LockedView } from "./form-outcome";
import { mockSubmitEvidence } from "./mock-deliverable-api";
import { useSend } from "./use-send";

type EvidenceFormProps = { dealId: string; startupName: string; deliverable: Deliverable };

const IDS = { views: "dv-ev-views", files: "dv-ev-files" } as const;
const MB = DELIVERABLE_LIMITS.MAX_FILE_BYTES / (1024 * 1024);
const ACCEPT = DELIVERABLE_LIMITS.FILE_TYPES.join(",");

const PROBLEM_KEY: Record<FileProblem["reason"], DeliverablesCopyKey> = {
  type: "dv.err.files.type",
  size: "dv.err.files.size",
  empty: "dv.err.files.empty",
};

// US-09: views the platform cannot give us, entered by the creator, with up to five screenshots. They are stored as
// creator-reported and the founder decides whether they count. Nothing is uploaded from here until the upload
// endpoint exists: the files are checked and their count is sent.
export function EvidenceForm({ dealId, startupName, deliverable }: EvidenceFormProps) {
  const online = useOnline();
  const { phase, notice, send } = useSend();
  const [views, setViews] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [touched, setTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const backHref = deliverablesHref(dealId);
  const parsed = parseViews(views);
  const check = checkFiles(files);
  const viewsError = (submitted || touched) && parsed === null ? copy["dv.err.views"] : undefined;
  const fileErrors = [
    ...(check.tooMany ? [fillCopy(copy["dv.err.files.max"], { max: DELIVERABLE_LIMITS.MAX_FILES })] : []),
    ...check.problems.map((problem) => fillCopy(copy[PROBLEM_KEY[problem.reason]], { name: problem.name, mb: MB })),
  ];

  if (phase === "done") {
    return (
      <DoneView
        title={copy["dv.ev.done.title"]}
        body={fillCopy(copy["dv.ev.creator_submitted"], { startup: startupName, days: DELIVERABLE_LIMITS.FOUNDER_DECISION_DAYS })}
        backHref={backHref}
        extra={<EvidenceLabel kind="reported" />}
      />
    );
  }
  if (phase === "locked") return <LockedView backHref={backHref} />;

  function onFiles(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    setFiles((current) => [...current, ...picked]);
    event.target.value = "";
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (!online || phase === "sending") return;
    if (parsed === null) {
      document.getElementById(IDS.views)?.focus();
      return;
    }
    if (fileErrors.length > 0) {
      document.getElementById(IDS.files)?.focus();
      return;
    }
    await send((attempt) => mockSubmitEvidence(deliverable.n, { views: parsed, fileCount: files.length }, attempt));
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <FormField
        label={copy["dv.ev.views.label"]}
        helper={copy["dv.ev.views.helper"]}
        error={viewsError}
        disabled={phase === "sending"}
        id={IDS.views}
      >
        {(control) => (
          <Input
            id={control.id}
            name="views"
            inputMode="numeric"
            autoComplete="off"
            value={views}
            onChange={(event) => setViews(event.target.value)}
            onBlur={() => setTouched(true)}
            invalid={control.invalid}
            disabled={control.disabled}
            aria-describedby={control["aria-describedby"]}
            className="num"
          />
        )}
      </FormField>

      <fieldset className="flex flex-col gap-2">
        <legend id="dv-ev-files-legend" className="text-label text-ink">
          {copy["dv.ev.files.label"]}
        </legend>
        <p id="dv-ev-files-helper" className="text-caption text-ink-muted">
          {fillCopy(copy["dv.ev.files.helper"], { max: DELIVERABLE_LIMITS.MAX_FILES, mb: MB })}
        </p>
        <div aria-live="polite" className="flex flex-col gap-1">
          {fileErrors.map((message) => (
            <p key={message} className="text-caption text-disputed">
              {message}
            </p>
          ))}
        </div>
        <input
          id={IDS.files}
          type="file"
          multiple
          accept={ACCEPT}
          disabled={phase === "sending"}
          aria-invalid={fileErrors.length > 0 ? true : undefined}
          aria-labelledby="dv-ev-files-legend"
          aria-describedby="dv-ev-files-helper"
          onChange={onFiles}
          className="min-h-11 text-body text-ink file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-field-edge file:bg-surface file:px-4 file:text-label file:text-ink"
        />
        {files.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2">
                <span className="min-w-0 truncate text-body text-ink">{file.name}</span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={phase === "sending"}
                  aria-label={fillCopy(copy["dv.ev.files.remove"], { name: file.name })}
                  onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                >
                  {copy["dv.ev.files.remove.short"]}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </fieldset>

      <div className="pb-safe sticky bottom-0 z-10 flex flex-col gap-3 border-t border-line bg-paper py-3">
        <EvidenceLabel kind="reported" />
        {!online ? <InlineNotice tone="warn">{copy["dv.offline"]}</InlineNotice> : null}
        {notice ? <InlineNotice tone="error">{copy[notice]}</InlineNotice> : null}
        <Button type="submit" disabled={!online} loading={phase === "sending"} loadingLabel={copy["dv.cta.sending"]} className="w-full sm:w-auto sm:self-start">
          {copy["dv.ev.cta"]}
        </Button>
      </div>
    </form>
  );
}
