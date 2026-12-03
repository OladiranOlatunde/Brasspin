"use client";

import { useEffect, useMemo, useState } from "react";
import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { InlineNotice } from "@/components/kit/inline-notice";
import { useMediaQuery } from "@/components/hooks/use-media-query";
import { useOnline } from "@/components/hooks/use-online";
import { Button } from "@/components/ui/button";
import { draftToOfferView } from "./draft-to-view";
import { draftKey, parseDraft } from "./draft-storage";
import { mockPublishOffer, MOCK_DRAFT_ID, MOCK_USER_ID } from "./mock-offer-api";
import { INITIAL_DRAFT, SECTIONS, withAtLeastOneRow, type OfferDraft, type OfferField, type SectionId } from "./offer-draft";
import {
  firstInvalidField,
  readySegments,
  sectionOfField,
  sectionStatus,
  validateOffer,
} from "./offer-validation";
import { PreviewPane } from "./preview-pane";
import { AUTHORITY_CHECKBOX_ID, PreviewStep } from "./preview-step";
import { ProgressRail } from "./progress-rail";
import { PublishedStep } from "./published-step";
import { saveStatusKey } from "./save-status";
import { SectionCard } from "./section-card";
import { fieldDomId, type SectionProps } from "./section-props";
import { sectionSummary } from "./section-summary";
import { AudienceSection } from "./sections/audience-section";
import { AvoidSection } from "./sections/avoid-section";
import { ContentSection } from "./sections/content-section";
import { DisclosureSection } from "./sections/disclosure-section";
import { GoalSection } from "./sections/goal-section";
import { PaySection } from "./sections/pay-section";
import { ProductSection } from "./sections/product-section";
import { RightsSection } from "./sections/rights-section";
import { summarisePay } from "./pay-summary";
import { useDraftAutosave } from "./use-draft-autosave";

type Step = "build" | "preview" | "published";

const SECTION_TITLES: Record<SectionId, string> = {
  product: copy["ob.s1.title"],
  goal: copy["ob.s2.title"],
  content: copy["ob.s3.title"],
  pay: copy["ob.s4.title"],
  rights: copy["ob.s5.title"],
  audience: copy["ob.s6.title"],
  avoid: copy["ob.s7.title"],
  disclosure: copy["ob.s8.title"],
};

function SectionBody({ id, props }: { id: SectionId; props: SectionProps }) {
  switch (id) {
    case "product":
      return <ProductSection {...props} />;
    case "goal":
      return <GoalSection {...props} />;
    case "content":
      return <ContentSection {...props} />;
    case "pay":
      return <PaySection {...props} />;
    case "rights":
      return <RightsSection {...props} />;
    case "audience":
      return <AudienceSection {...props} />;
    case "avoid":
      return <AvoidSection {...props} />;
    case "disclosure":
      return <DisclosureSection />;
  }
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// US-01 offer builder against mock data. All writes go through mock-offer-api until the /api/v1 endpoints exist.
export function OfferBuilderFlow() {
  const [draft, setDraft] = useState<OfferDraft>(INITIAL_DRAFT);
  const [hydrated, setHydrated] = useState(false);
  const [resumed, setResumed] = useState(false);
  const [step, setStep] = useState<Step>("build");
  const [touched, setTouched] = useState<ReadonlySet<OfferField>>(() => new Set());
  const [submitted, setSubmitted] = useState(false);
  const [openSection, setOpenSection] = useState<SectionId>("product");
  const [focusField, setFocusField] = useState<OfferField | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [authorityTried, setAuthorityTried] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [offlineBlocked, setOfflineBlocked] = useState(false);
  const [offerUrl, setOfferUrl] = useState("");
  const [today] = useState(todayIso);

  const online = useOnline();
  const desktop = useMediaQuery("(min-width: 64rem)");
  const saveState = useDraftAutosave(draft, hydrated);

  useEffect(() => {
    try {
      const restored = parseDraft(window.localStorage.getItem(draftKey(MOCK_USER_ID, MOCK_DRAFT_ID)));
      if (restored) {
        setDraft(withAtLeastOneRow(restored));
        setResumed(true);
      }
    } catch {
      // Storage can be blocked. The builder starts empty.
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (focusField === null) return;
    document.getElementById(fieldDomId(focusField))?.focus();
    setFocusField(null);
  }, [focusField]);

  const errors = useMemo(() => validateOffer(draft, today), [draft, today]);
  const segments = useMemo(() => readySegments(errors), [errors]);
  const offer = useMemo(() => draftToOfferView(draft), [draft]);
  const pay = summarisePay(draft.flatPayCents, draft.slots);
  const statusKey = saveStatusKey(saveState);

  const sectionProps: SectionProps = {
    draft,
    errors,
    todayIso: today,
    isVisible: (field) => submitted || touched.has(field),
    onChange: (patch) => setDraft((current) => ({ ...current, ...patch })),
    onBlur: (field) => setTouched((current) => (current.has(field) ? current : new Set(current).add(field))),
  };

  function handlePreview() {
    setSubmitted(true);
    if (!online) {
      setOfflineBlocked(true);
      return;
    }
    setOfflineBlocked(false);
    const first = firstInvalidField(errors);
    if (first !== null) {
      setOpenSection(sectionOfField(first));
      setFocusField(first);
      return;
    }
    setStep("preview");
    window.scrollTo(0, 0);
  }

  async function handlePublish() {
    setPublishError(null);
    if (!online) {
      setOfflineBlocked(true);
      return;
    }
    setOfflineBlocked(false);
    if (!acknowledged) {
      setAuthorityTried(true);
      document.getElementById(AUTHORITY_CHECKBOX_ID)?.focus();
      return;
    }
    setPublishing(true);
    const result = await mockPublishOffer(draft, today);
    setPublishing(false);
    if (!result.ok) {
      setPublishError(result.message);
      return;
    }
    try {
      window.localStorage.removeItem(draftKey(MOCK_USER_ID, MOCK_DRAFT_ID));
    } catch {
      // Nothing to clear if storage is blocked.
    }
    setOfferUrl(`${window.location.origin}/offers/${result.data.slug}`);
    setStep("published");
    window.scrollTo(0, 0);
  }

  if (step === "published") return <PublishedStep offerUrl={offerUrl} />;

  if (step === "preview") {
    return (
      <PreviewStep
        offer={offer}
        termsClear={errors.flatPay === undefined && errors.slots === undefined}
        acknowledged={acknowledged}
        onAcknowledgedChange={setAcknowledged}
        showAuthorityError={authorityTried && !acknowledged}
        publishing={publishing}
        publishError={publishError}
        offlineBlocked={offlineBlocked}
        onBack={() => {
          setStep("build");
          setPublishError(null);
        }}
        onPublish={handlePublish}
      />
    );
  }

  return (
    <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="flex min-w-0 flex-col gap-4">
        <header className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="text-title-1 font-semibold text-ink">{copy["ob.title"]}</h1>
            <p aria-live="polite" className="text-caption text-ink-muted">
              {statusKey ? copy[statusKey] : null}
            </p>
          </div>
          <ProgressRail segments={segments} />
          {resumed ? <p className="text-caption text-ink-muted">{copy["ob.resumed"]}</p> : null}
          <InlineNotice tone="info">{copy["ob.mock.notice"]}</InlineNotice>
          {!online ? <InlineNotice tone="warn">{copy["ob.offline.banner"]}</InlineNotice> : null}
        </header>

        {SECTIONS.map((section) => (
          <SectionCard
            key={section.id}
            id={`ob-section-${section.id}`}
            title={SECTION_TITLES[section.id]}
            status={sectionStatus(draft, errors, section.id)}
            summary={sectionSummary(draft, section.id)}
            open={desktop || openSection === section.id}
            onToggle={() => setOpenSection(section.id)}
          >
            <SectionBody id={section.id} props={sectionProps} />
          </SectionCard>
        ))}

        <div className="pb-safe sticky bottom-0 z-10 flex flex-col gap-3 border-t border-line bg-paper py-3">
          {offlineBlocked ? <InlineNotice tone="warn">{copy["ob.offline.blocked"]}</InlineNotice> : null}
          <div className="flex items-center justify-between gap-3">
            <p className="num text-num text-ink">{pay ? pay.maxLine : null}</p>
            <Button onClick={handlePreview}>{copy["ob.preview.cta"]}</Button>
          </div>
        </div>
      </div>

      <aside className="sticky top-6 hidden lg:block">
        <PreviewPane offer={offer} />
      </aside>
    </div>
  );
}
