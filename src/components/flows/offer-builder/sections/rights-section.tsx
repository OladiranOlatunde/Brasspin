import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { ChoiceCards, type ChoiceOption } from "@/components/kit/choice-cards";
import { InlineNotice } from "@/components/kit/inline-notice";
import { USAGE_RIGHTS, type UsageRights } from "@/components/offers/offer-types";
import { fieldDomId, fieldError, type SectionProps } from "../section-props";

const OPTIONS: readonly ChoiceOption<UsageRights>[] = USAGE_RIGHTS.map((value) => ({
  value,
  title: copy[`ob.rights.${value}.title`],
  description: copy[`ob.rights.${value}.desc`],
}));

export function RightsSection(props: SectionProps) {
  return (
    <div className="flex flex-col gap-4">
      <ChoiceCards
        name="usageRights"
        legend={copy["ob.rights.legend"]}
        helper={copy["ob.rights.helper"]}
        error={fieldError(props, "usageRights")}
        options={OPTIONS}
        value={props.draft.usageRights}
        onChange={(usageRights) => props.onChange({ usageRights })}
        onBlur={() => props.onBlur("usageRights")}
        firstInputId={fieldDomId("usageRights")}
      />
      {props.draft.usageRights === "ads" ? (
        <InlineNotice tone="info">{copy["ob.rights.ads.note"]}</InlineNotice>
      ) : null}
    </div>
  );
}
