import Link from "next/link";
import { MARKETING_COPY as copy } from "@/components/copy/marketing";
import { buttonStyles } from "@/components/ui/button-styles";
import { isFeatureEnabled } from "@/config/feature-flags";

// The creator link depends on BOARD_ENABLED, which is read per request, so this page is not built ahead of time.
export const dynamic = "force-dynamic";

const FAQ = [
  { q: copy["pw.faq.q1"], a: copy["pw.faq.a1"] },
  { q: copy["pw.faq.q2"], a: copy["pw.faq.a2"] },
  { q: copy["pw.faq.q3"], a: copy["pw.faq.a3"] },
  { q: copy["pw.faq.q4"], a: copy["pw.faq.a4"] },
] as const;

const FOUNDER_STEPS = [copy["fo.welcome.step1"], copy["fo.welcome.step2"], copy["fo.welcome.step3"]] as const;
const CREATOR_STEPS = [copy["cr.welcome.point1"], copy["cr.welcome.point2"], copy["cr.welcome.point3"]] as const;

type StepsProps = {
  title: string;
  description: string;
  steps: readonly string[];
};

function Steps({ title, description, steps }: StepsProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-title-3 font-semibold text-ink">{title}</h3>
        <p className="max-w-prose text-body text-ink-soft">{description}</p>
      </div>
      <ol className="flex flex-col gap-3">
        {steps.map((step, index) => (
          <li key={step} className="flex items-baseline gap-3 text-body text-ink">
            <span className="num text-ink-muted">{index + 1}</span>
            {step}
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function HomePage() {
  return (
    <>
      <section className="mx-auto w-full max-w-marketing px-4 py-16 md:px-6 lg:px-8 lg:py-24">
        <p className="text-micro font-medium text-ink-muted uppercase">{copy["land.eyebrow"]}</p>
        <h1 className="mt-4 max-w-3xl text-title-1 font-semibold text-ink md:text-display">
          {copy["land.h1.lead"]}{" "}
          <span className="font-serif font-normal italic">{copy["land.h1.accent"]}</span>
        </h1>
        <p className="mt-6 max-w-prose text-body-lg text-ink-soft">{copy["land.sub"]}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/founder/offers/new" className={buttonStyles({ variant: "primary" })}>
            {copy["land.cta.founder"]}
          </Link>
          {isFeatureEnabled("board") ? (
            <Link href="/offers" className={buttonStyles({ variant: "secondary" })}>
              {copy["land.cta.creator"]}
            </Link>
          ) : null}
        </div>
        <p className="mt-4 text-caption text-ink-muted">{copy["land.microcopy"]}</p>
      </section>

      <section aria-labelledby="how-title" className="border-t border-line bg-surface">
        <div className="mx-auto w-full max-w-marketing px-4 py-12 md:px-6 lg:px-8 lg:py-16">
          <h2 id="how-title" className="text-title-2 font-semibold text-ink">
            {copy["how.title"]}
          </h2>
          <div className="mt-8 grid gap-10 md:grid-cols-2">
            <Steps
              title={copy["fork.opt.founder.title"]}
              description={copy["fork.opt.founder.desc"]}
              steps={FOUNDER_STEPS}
            />
            <Steps
              title={copy["fork.opt.creator.title"]}
              description={copy["fork.opt.creator.desc"]}
              steps={CREATOR_STEPS}
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="faq-title" className="border-t border-line">
        <div className="mx-auto w-full max-w-form px-4 py-12 md:px-6 lg:px-8 lg:py-16">
          <h2 id="faq-title" className="text-title-2 font-semibold text-ink">
            {copy["faq.title"]}
          </h2>
          <div className="mt-6">
            {FAQ.map((item) => (
              <details key={item.q} className="border-b border-line py-2">
                <summary className="flex min-h-11 cursor-pointer items-center text-label text-ink">
                  {item.q}
                </summary>
                <p className="pb-2 text-body text-ink-soft">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
