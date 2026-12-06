import { AlertTriangleIcon } from "@/components/icons/alert-triangle-icon";
import { MinusIcon } from "@/components/icons/minus-icon";
import { APPLY_COPY as copy } from "@/components/copy/apply";
import { fillCopy } from "@/components/copy/fill-copy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { APPLY_LIMITS } from "./apply-limits";

type WorkLinksFieldProps = {
  links: readonly string[];
  invalidRows: readonly boolean[];
  error: string | undefined;
  firstInputId: string;
  disabled: boolean;
  onChange: (links: string[]) => void;
  onBlur: () => void;
};

// One or more links to the creator's work, up to the endpoint's limit (PRD US-04). The first row holds the field's id,
// so "focus the first error" lands on it.
export function WorkLinksField({ links, invalidRows, error, firstInputId, disabled, onChange, onBlur }: WorkLinksFieldProps) {
  const messageId = `${firstInputId}-message`;
  const canAdd = links.length < APPLY_LIMITS.WORK_LINKS_MAX;
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={messageId}>
      <legend className="text-label text-ink">{copy["ap.links.label"]}</legend>
      <div id={messageId} aria-live="polite">
        {error ? (
          <p className="flex items-start gap-1 text-caption text-disputed">
            <span className="mt-px shrink-0">
              <AlertTriangleIcon size={16} />
            </span>
            {error}
          </p>
        ) : (
          <p className="text-caption text-ink-muted">{fillCopy(copy["ap.links.helper"], { max: APPLY_LIMITS.WORK_LINKS_MAX })}</p>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {links.map((link, index) => (
          <li key={index} className="flex items-start gap-2">
            <Input
              id={index === 0 ? firstInputId : undefined}
              name={`workLink${index}`}
              type="url"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              aria-label={fillCopy(copy["ap.links.row"], { n: index + 1 })}
              placeholder={copy["ap.links.placeholder"]}
              value={link}
              onChange={(event) => onChange(links.map((current, i) => (i === index ? event.target.value : current)))}
              onBlur={onBlur}
              invalid={invalidRows[index] === true || (error !== undefined && index === 0 && link.trim() === "")}
              disabled={disabled}
              maxLength={APPLY_LIMITS.LINK_MAX}
            />
            {links.length > 1 ? (
              <Button
                variant="secondary"
                disabled={disabled}
                aria-label={fillCopy(copy["ap.links.remove"], { n: index + 1 })}
                onClick={() => onChange(links.filter((_, i) => i !== index))}
              >
                <MinusIcon size={16} />
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {canAdd ? (
        <Button variant="ghost" disabled={disabled} onClick={() => onChange([...links, ""])} className="self-start">
          {copy["ap.links.add"]}
        </Button>
      ) : null}
    </fieldset>
  );
}
