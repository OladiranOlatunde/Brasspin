import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { FormField } from "@/components/kit/form-field";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { TEXT_LIMITS } from "../offer-limits";
import { fieldDomId, fieldError, type SectionProps } from "../section-props";

export function AvoidSection(props: SectionProps) {
  const { draft, onChange, onBlur } = props;
  return (
    <div className="flex flex-col gap-4">
      <FormField
        id={fieldDomId("mustShow")}
        label={copy["ob.show.label"]}
        helper={copy["ob.show.helper"]}
        error={fieldError(props, "mustShow")}
        counter={{ current: draft.mustShow.length, max: TEXT_LIMITS.MUST_MAX }}
      >
        {(control) => (
          <Textarea
            {...control}
            placeholder={copy["ob.show.placeholder"]}
            value={draft.mustShow}
            onChange={(event) => onChange({ mustShow: event.target.value })}
            onBlur={() => onBlur("mustShow")}
          />
        )}
      </FormField>
      <FormField
        id={fieldDomId("mustAvoid")}
        label={copy["ob.avoid.label"]}
        helper={copy["ob.avoid.helper"]}
        error={fieldError(props, "mustAvoid")}
        counter={{ current: draft.mustAvoid.length, max: TEXT_LIMITS.MUST_MAX }}
      >
        {(control) => (
          <Textarea
            {...control}
            placeholder={copy["ob.avoid.placeholder"]}
            value={draft.mustAvoid}
            onChange={(event) => onChange({ mustAvoid: event.target.value })}
            onBlur={() => onBlur("mustAvoid")}
          />
        )}
      </FormField>
      <div>
        <Button
          variant="secondary"
          onClick={() => {
            onChange({ mustAvoid: copy["ob.avoid.chip"] });
            onBlur("mustAvoid");
          }}
        >
          {copy["ob.avoid.chip"]}
        </Button>
      </div>
    </div>
  );
}
