import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { FormField } from "@/components/kit/form-field";
import { Input } from "@/components/ui/input";
import { TEXT_LIMITS } from "../offer-limits";
import { fieldDomId, fieldError, type SectionProps } from "../section-props";

export function ProductSection(props: SectionProps) {
  const { draft, onChange, onBlur } = props;
  return (
    <div className="flex flex-col gap-4">
      <FormField
        id={fieldDomId("productUrl")}
        label={copy["ob.url.label"]}
        helper={copy["ob.url.helper"]}
        error={fieldError(props, "productUrl")}
      >
        {(control) => (
          <Input
            {...control}
            type="url"
            inputMode="url"
            autoComplete="url"
            enterKeyHint="next"
            placeholder={copy["ob.url.placeholder"]}
            value={draft.productUrl}
            onChange={(event) => onChange({ productUrl: event.target.value })}
            onBlur={() => onBlur("productUrl")}
          />
        )}
      </FormField>
      <FormField
        id={fieldDomId("pitch")}
        label={copy["ob.pitch.label"]}
        helper={copy["ob.pitch.helper"]}
        error={fieldError(props, "pitch")}
        counter={{ current: draft.pitch.length, max: TEXT_LIMITS.PITCH_MAX }}
      >
        {(control) => (
          <Input
            {...control}
            type="text"
            enterKeyHint="next"
            placeholder={copy["ob.pitch.placeholder"]}
            value={draft.pitch}
            onChange={(event) => onChange({ pitch: event.target.value })}
            onBlur={() => onBlur("pitch")}
          />
        )}
      </FormField>
    </div>
  );
}
