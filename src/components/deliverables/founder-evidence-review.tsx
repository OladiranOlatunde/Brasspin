"use client";

import { useState } from "react";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { fillCopy } from "@/components/copy/fill-copy";
import { formatDay } from "@/components/offers/format-day";
import { EvidenceLabel } from "./evidence-label";
import { FounderPostList } from "./founder-post-list";
import type { Deliverable } from "./deliverable-types";

type Decision = "accept" | "exclude";

export function FounderEvidenceReview({ deliverable, today }: { deliverable: Deliverable; today: string }) {
  const evidence = deliverable.evidence;
  const [decision, setDecision] = useState<Decision>("accept");
  const [saved, setSaved] = useState<Decision | null>(null);
  if (!evidence || evidence.state !== "creator_submitted") return null;

  const submitted = evidence.submittedOn ? new Date(`${evidence.submittedOn}T00:00:00Z`) : null;
  const deadline = submitted ? new Date(submitted.getTime() + 3 * 24 * 60 * 60 * 1000) : null;
  const deadlineIso = deadline?.toISOString().slice(0, 10);
  const expired = !deadlineIso || today > deadlineIso;

  if (expired) {
    return <p role="status" className="text-body text-ink-soft">{copy["dv.review.expired"]}</p>;
  }

  return (
    <section aria-labelledby="dv-review-title" className="flex max-w-form flex-col gap-5 rounded-lg border border-line bg-surface p-5">
      <h1 id="dv-review-title" className="text-title-1 font-semibold text-ink">{copy["dv.review.title"]}</h1>
      <p className="text-body text-ink-soft">{fillCopy(copy["dv.review.deadline"], { date: formatDay(deadlineIso!) })}</p>
      <FounderPostList posts={deliverable.posts} />
      <p className="num text-num-xl text-ink">{evidence.views?.toLocaleString("en-US")} {copy["dv.review.views.unit"]}</p>
      <EvidenceLabel kind="reported" />
      <p className="text-caption text-ink-muted">{fillCopy(copy["dv.review.files.count"], { count: evidence.fileCount ?? 0 })}</p>
      {saved ? (
        <p role="status" className="text-body text-ink">
          {saved === "accept" ? copy["dv.review.done.accepted"] : copy["dv.review.done.excluded"]}
        </p>
      ) : (
        <form onSubmit={(event) => { event.preventDefault(); setSaved(decision); }} className="flex flex-col gap-4">
          <fieldset className="flex flex-col gap-3">
            <legend className="text-label text-ink">{copy["dv.review.decision.label"]}</legend>
            <label className="flex min-h-11 items-center gap-3 text-body text-ink">
              <input type="radio" name="reported-number-decision" value="accept" checked={decision === "accept"} onChange={() => setDecision("accept")} />
              {copy["dv.review.accept"]}
            </label>
            <label className="flex min-h-11 items-center gap-3 text-body text-ink">
              <input type="radio" name="reported-number-decision" value="exclude" checked={decision === "exclude"} onChange={() => setDecision("exclude")} />
              {copy["dv.review.exclude"]}
            </label>
          </fieldset>
          <button type="submit" className="min-h-11 self-start rounded-md bg-ink px-5 text-label font-semibold text-white">{copy["dv.review.submit"]}</button>
        </form>
      )}
    </section>
  );
}
