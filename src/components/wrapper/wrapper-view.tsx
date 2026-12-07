import type { ReactNode } from "react";
import { fillCopy } from "@/components/copy/fill-copy";
import { WRAPPER_COPY as copy } from "@/components/copy/wrapper";
import { CheckCircleIcon } from "@/components/icons/check-circle-icon";
import { InfoIcon } from "@/components/icons/info-icon";
import { CopyButton } from "@/components/kit/copy-button";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";
import { BRAND } from "@/config/brand";
import { isFeatureEnabled } from "@/config/feature-flags";
import { DemoPlayer, demoTitle } from "./demo-player";
import { ReportSheet } from "./report-sheet";
import type { PublishedWrapper, WrapperData, WrapperDemo } from "./wrapper-types";
import { initials, isFirstPartyAsset, isSafeHomeUrl, poweredByHref } from "./wrapper-links";

const SCREENSHOTS_MAX = 3; // PRD 7.4.2: "up to 3 screenshots"

function Shell({ children, preview = false }: { children: ReactNode; preview?: boolean }) {
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-link flex-col gap-6 px-4 py-8 pt-safe pb-safe">
      {preview ? (
        <p className="flex items-center gap-2 rounded-lg bg-sunken px-3 py-2 text-caption text-ink-soft">
          <span className="text-label text-ink">{copy["wr.sample"]}</span>
          {copy["wr.sample.note"]}
        </p>
      ) : null}
      {children}
    </main>
  );
}

function Avatar({ name, src }: { name: string; src: string | null }) {
  return (
    <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sunken text-label text-ink-soft">
      {isFirstPartyAsset(src) ? (
        // eslint-disable-next-line @next/next/no-img-element -- a fixed-size first-party avatar
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        <span aria-hidden="true">{initials(name)}</span>
      )}
    </span>
  );
}

function VerificationLabel({ verification }: { verification: PublishedWrapper["creator"]["verification"] }) {
  if (verification === "youtube_verified") {
    return (
      <span className="flex items-center gap-1 text-caption text-verified">
        <CheckCircleIcon size={16} />
        {copy["wr.verified.youtube"]}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 text-caption text-ink-muted">
      <InfoIcon size={16} />
      {copy["wr.verified.self"]}
    </span>
  );
}

function Demo({ demo, creator, startup }: { demo: WrapperDemo; creator: string; startup: string }) {
  if (demo.kind === "video") {
    return <DemoPlayer embedUrl={demo.embedUrl} posterSrc={demo.posterSrc} title={demoTitle(creator, startup)} />;
  }
  const images = demo.images.filter((image) => isFirstPartyAsset(image.src)).slice(0, SCREENSHOTS_MAX);
  if (images.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2">
      {images.map((image) => (
        <li key={image.src} className="overflow-hidden rounded-xl border border-line">
          {/* eslint-disable-next-line @next/next/no-img-element -- first-party screenshots only */}
          <img src={image.src} alt={image.alt} className="w-full" />
        </li>
      ))}
    </ul>
  );
}

function Footer({ code, reportAction }: { code: string; reportAction: string | null }) {
  return (
    <footer className="flex flex-col items-start gap-1">
      <a href={poweredByHref(code)} className="inline-flex min-h-11 items-center text-caption text-ink-soft underline underline-offset-2">
        {fillCopy(copy["wr.powered"], { brand: BRAND.name })}
      </a>
      {reportAction ? <ReportSheet action={reportAction} /> : null}
    </footer>
  );
}

function Published({ data }: { data: PublishedWrapper }) {
  const { creator, startup, promo } = data;
  const unavailable = data.destination === "unavailable";
  return (
    <Shell preview={data.preview}>
      <header className="flex items-center gap-3">
        <Avatar name={creator.displayName} src={creator.avatarSrc} />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="truncate text-label text-ink">{creator.displayName}</p>
          <VerificationLabel verification={creator.verification} />
          <p className="text-caption text-ink-soft">{copy["wr.paid"]}</p>
        </div>
      </header>

      <div className="flex flex-col gap-2">
        <h1 className="text-title-1 font-semibold text-ink">{data.hook}</h1>
        <p className="text-body-lg text-ink-soft">{data.subheadline}</p>
      </div>

      {data.demo ? <Demo demo={data.demo} creator={creator.displayName} startup={startup.name} /> : null}

      {promo ? (
        <section aria-label={copy["wr.code.label"]} className="flex flex-col gap-2 rounded-xl bg-sunken p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-baseline gap-2">
              <span className="text-caption text-ink-muted">{copy["wr.code.label"]}</span>
              <span className="num text-num-lg text-ink">{promo.code}</span>
            </p>
            <CopyButton text={promo.code} label={copy["wr.code.copy"]} copiedLabel={copy["wr.code.copied"]} variant="secondary" />
          </div>
          <p className="text-body text-ink-soft">{promo.offerText}</p>
        </section>
      ) : null}

      {unavailable ? (
        <Button disabled className="w-full">
          {copy["wr.cta.unavailable"]}
        </Button>
      ) : (
        <a href={data.ctaHref} className={buttonStyles({ className: "w-full" })}>
          {data.ctaLabel}
        </a>
      )}

      <p className="text-caption text-ink-soft">
        {fillCopy(copy["wr.disclosure"], { creator: creator.displayName, startup: startup.name })}
      </p>
      <Footer code={data.code} reportAction={data.reportAction} />
    </Shell>
  );
}

type NoticeProps = {
  title: string;
  body: string;
  action?: { href: string; label: string; external: boolean };
  code?: string;
};

function Notice({ title, body, action, code }: NoticeProps) {
  return (
    <Shell>
      <div className="flex flex-col items-start gap-4 py-8">
        <h1 className="text-title-1 font-semibold text-ink">{title}</h1>
        <p className="max-w-prose text-body-lg text-ink-soft">{body}</p>
        {action ? (
          <a
            href={action.href}
            {...(action.external ? { rel: "noopener noreferrer nofollow" } : {})}
            className={buttonStyles({ className: "self-start" })}
          >
            {action.label}
          </a>
        ) : null}
      </div>
      {code ? <Footer code={code} reportAction={null} /> : null}
    </Shell>
  );
}

function homeAction(startup: { name: string; homeUrl: string | null } | null, label: string): NoticeProps["action"] {
  if (!startup || !isSafeHomeUrl(startup.homeUrl)) return undefined;
  return { href: startup.homeUrl, label: fillCopy(label, { startup: startup.name }), external: true };
}

// The link page in every state (FES-001 17.1, PRD 7.4.8). Server-rendered; the only client code is the demo player
// and the copy button, so nothing loads from another host until the visitor presses play.
export function WrapperView({ data }: { data: WrapperData }) {
  switch (data.state) {
    case "published":
      return <Published data={data} />;
    case "ended":
      return (
        <Notice
          title={copy["wr.ended.title"]}
          body={fillCopy(copy["wr.ended.body"], { startup: data.startup.name })}
          action={homeAction(data.startup, copy["wr.ended.action"])}
          code={data.code}
        />
      );
    case "paused":
      return (
        <Notice
          title={copy["wr.paused.title"]}
          body={copy["wr.paused.body"]}
          action={homeAction(data.startup, copy["wr.paused.action"])}
          code={data.code}
        />
      );
    case "revoked":
      return (
        <Notice
          title={copy["wr.revoked.title"]}
          body={
            data.startup
              ? fillCopy(copy["wr.revoked.body"], { startup: data.startup.name })
              : copy["wr.revoked.body.nostartup"]
          }
          action={homeAction(data.startup, copy["wr.ended.action"])}
          code={data.code}
        />
      );
    case "unknown":
      return (
        <Notice
          title={copy["wr.unknown.title"]}
          body={copy["wr.unknown.body"]}
          action={isFeatureEnabled("board") ? { href: "/offers", label: copy["wr.unknown.action"], external: false } : undefined}
        />
      );
  }
}
