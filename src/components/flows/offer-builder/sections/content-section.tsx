import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { ChoiceCards, type ChoiceOption } from "@/components/kit/choice-cards";
import { InlineNotice } from "@/components/kit/inline-notice";
import { DELIVERABLE_TYPES, type DeliverableType } from "@/components/offers/offer-types";
import { DeliverableRows } from "../deliverable-rows";
import { fieldDomId, fieldError, type SectionProps } from "../section-props";

const OPTIONS: readonly ChoiceOption<DeliverableType>[] = DELIVERABLE_TYPES.map((value) => ({
  value,
  title: copy[`ob.type.${value}.title`],
  description: copy[`ob.type.${value}.desc`],
}));

export function ContentSection(props: SectionProps) {
  const { draft, onChange, onBlur, todayIso, isVisible } = props;
  return (
    <div className="flex flex-col gap-6">
      <ChoiceCards
        name="deliverableType"
        legend={copy["ob.type.legend"]}
        error={fieldError(props, "deliverableType")}
        options={OPTIONS}
        value={draft.deliverableType}
        onChange={(deliverableType) => onChange({ deliverableType })}
        onBlur={() => onBlur("deliverableType")}
        firstInputId={fieldDomId("deliverableType")}
      />
      {draft.deliverableType === "ugc_production" ? (
        <InlineNotice tone="info">{copy["ob.type.ugc_note"]}</InlineNotice>
      ) : null}
      <DeliverableRows
        rows={draft.deliverables}
        todayIso={todayIso}
        firstInputId={fieldDomId("deliverables")}
        error={fieldError(props, "deliverables")}
        showRowErrors={isVisible("deliverables")}
        onChange={(deliverables) => onChange({ deliverables })}
        onBlur={() => onBlur("deliverables")}
      />
    </div>
  );
}
