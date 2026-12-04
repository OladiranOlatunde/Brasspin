import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { ChoiceCards, type ChoiceOption } from "@/components/kit/choice-cards";
import { OBJECTIVES, type Objective } from "@/components/offers/offer-types";
import { fieldDomId, fieldError, type SectionProps } from "../section-props";

const OPTIONS: readonly ChoiceOption<Objective>[] = OBJECTIVES.map((value) => ({
  value,
  title: copy[`ob.goal.${value}.title`],
  description: copy[`ob.goal.${value}.desc`],
}));

export function GoalSection(props: SectionProps) {
  return (
    <ChoiceCards
      name="objective"
      legend={copy["ob.goal.legend"]}
      helper={copy["ob.goal.helper"]}
      error={fieldError(props, "objective")}
      options={OPTIONS}
      value={props.draft.objective}
      onChange={(objective) => props.onChange({ objective })}
      onBlur={() => props.onBlur("objective")}
      firstInputId={fieldDomId("objective")}
    />
  );
}
