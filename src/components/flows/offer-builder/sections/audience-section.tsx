import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { FormField } from "@/components/kit/form-field";
import { Textarea } from "@/components/ui/textarea";
import { TEXT_LIMITS } from "../offer-limits";
import { fieldDomId, fieldError, type SectionProps } from "../section-props";

export function AudienceSection(props: SectionProps) {
  const { draft, onChange, onBlur } = props;
  return (
    <FormField
      id={fieldDomId("audienceProblem")}
      label={copy["ob.audience.label"]}
      helper={copy["ob.audience.helper"]}
      error={fieldError(props, "audienceProblem")}
      counter={{ current: draft.audienceProblem.length, max: TEXT_LIMITS.AUDIENCE_MAX }}
    >
      {(control) => (
        <Textarea
          {...control}
          placeholder={copy["ob.audience.placeholder"]}
          value={draft.audienceProblem}
          onChange={(event) => onChange({ audienceProblem: event.target.value })}
          onBlur={() => onBlur("audienceProblem")}
        />
      )}
    </FormField>
  );
}
