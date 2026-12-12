import { WRAPPER_COPY as copy } from "@/components/copy/wrapper";
import { Button } from "@/components/ui/button";
import { textareaStyles } from "@/components/ui/field-styles";

const REASONS = ["misleading", "spam", "unsafe", "other"] as const;
const NOTE_MAX = 500; // the PRD gives no limit; the endpoint must enforce its own

// "Report this page": a small disclosure with reason chips and an optional note (FES-001 17.1). A plain HTML form,
// so it works without JavaScript. It posts to `action`, an endpoint Backend owns and has not shipped yet.
export function ReportSheet({ action }: { action: string }) {
  return (
    <details className="group text-caption text-ink-soft">
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-caption text-ink-soft underline underline-offset-2">
        {copy["wr.report"]}
      </summary>
      <form method="post" action={action} className="mt-2 flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-label text-ink">{copy["wr.report.title"]}</legend>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((reason, index) => (
              <label
                key={reason}
                className="press flex min-h-11 cursor-pointer items-center rounded-full border border-field-edge bg-surface px-4 text-label text-ink has-checked:border-brand has-checked:ring-2 has-checked:ring-brand has-checked:bg-brand-tint has-checked:text-brand-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
              >
                <input type="radio" name="reason" value={reason} required={index === 0} className="sr-only" />
                {copy[`wr.report.reason.${reason}`]}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col gap-2 text-label text-ink">
          {copy["wr.report.note"]}
          <textarea name="note" rows={3} maxLength={NOTE_MAX} className={textareaStyles()} />
        </label>
        <Button type="submit" variant="secondary" className="self-start">
          {copy["wr.report.send"]}
        </Button>
      </form>
    </details>
  );
}
