"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { INVITES_COPY as copy } from "@/components/copy/invites";
import { fillCopy } from "@/components/copy/fill-copy";
import { useOnline } from "@/components/hooks/use-online";
import { Card } from "@/components/kit/card";
import { CardTitle } from "@/components/kit/card-title";
import { InlineNotice } from "@/components/kit/inline-notice";
import { formatDay } from "@/components/offers/format-day";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";
import { Skeleton } from "@/components/ui/skeleton";
import { TermsBlock } from "./terms-block";
import type { AcceptActions, AcceptView as View, InvitePreview } from "./invite-types";

type Props = { view: View; actions: AcceptActions };

const link = "inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2";
const day = (iso: string) => formatDay(iso.slice(0, 10));

function Heading({ children }: { children: string }) {
  return (
    <h1 id="invite-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
      {children}
    </h1>
  );
}

// The creator's screen for a private invite, built for a phone (Designer PR 119 section 5). The whole terms sit above the one ink
// button, so nobody accepts what they have not been shown. Opening this page, or the sign-in link, changes nothing:
// only a press of Accept does. The invite link is not a sign-in: the address on the invite is the only one that can accept.
export function AcceptView({ view, actions }: Props) {
  const online = useOnline();
  const [phase, setPhase] = useState<View>(view);
  const [busy, setBusy] = useState<"accept" | "decline" | "signin" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmingDecline, setConfirmingDecline] = useState(false);
  const declineTrigger = useRef<HTMLButtonElement>(null);
  const declineHeading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // After a screen change the heading takes focus, so a screen reader announces where it is. Not on first render.
  useEffect(() => {
    if (!moved.current) {
      moved.current = true;
      return;
    }
    document.getElementById("invite-heading")?.focus();
  }, [phase.state]);

  useEffect(() => {
    if (confirmingDecline) declineHeading.current?.focus();
  }, [confirmingDecline]);

  function cancelDecline() {
    setConfirmingDecline(false);
    queueMicrotask(() => declineTrigger.current?.focus());
  }

  async function run(kind: "accept" | "decline" | "signin", preview: InvitePreview) {
    if (busy || !online) return;
    setNotice(null);
    setBusy(kind);
    try {
      const result = await (kind === "accept" ? actions.accept() : kind === "decline" ? actions.decline() : actions.sendSignInLink());
      if (result.ok) {
        setConfirmingDecline(false);
        setPhase(kind === "accept" ? { state: "accepted", preview } : kind === "decline" ? { state: "declined" } : { state: "sign_in_sent", preview });
      } else if (result.reason === "closed") {
        setConfirmingDecline(false);
        setPhase({ state: "closed" });
      } else {
        setNotice(kind === "signin" ? copy["invite.signin.failed"] : copy["invite.error"]);
      }
    } catch {
      setNotice(kind === "signin" ? copy["invite.signin.failed"] : copy["invite.error"]);
    }
    setBusy(null);
  }

  switch (phase.state) {
    case "loading":
      return (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Heading>{copy["invite.title"]}</Heading>
          <p role="status" className="text-body text-ink-soft">{copy["invite.loading"]}</p>
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-48" />
        </div>
      );
    case "closed":
      return (
        <div className="flex flex-col items-start gap-3">
          <Heading>{copy["invite.closed.title"]}</Heading>
          <p className="max-w-prose text-body-lg text-ink-soft">{copy["invite.closed.body"]}</p>
        </div>
      );
    case "changed":
      return (
        <div className="flex flex-col items-start gap-3">
          <Heading>{copy["invite.closed.title"]}</Heading>
          <p className="max-w-prose text-body-lg text-ink-soft">{copy["invite.changed"]}</p>
        </div>
      );
    case "expired_known":
      return (
        <div className="flex flex-col items-start gap-3">
          <Heading>{copy["invite.closed.title"]}</Heading>
          <p className="max-w-prose text-body-lg text-ink-soft">{fillCopy(copy["invite.expired.known"], { date: day(phase.expiresAt) })}</p>
          <Link href="/founder/offers" className={buttonStyles()}>{copy["invite.expired.known.action"]}</Link>
        </div>
      );
    case "revoked_known":
      return (
        <div className="flex flex-col items-start gap-3">
          <Heading>{copy["invite.closed.title"]}</Heading>
          <p className="max-w-prose text-body-lg text-ink-soft">{copy["invite.revoked.known"]}</p>
          <Link href="/founder/offers" className={buttonStyles()}>{copy["invite.revoked.known.action"]}</Link>
        </div>
      );
    case "already_accepted":
      return (
        <div className="flex flex-col items-start gap-3">
          <Heading>{copy["invite.accepted.already"]}</Heading>
          <Link href={phase.dealHref} className={buttonStyles()}>{copy["invite.accepted.already.action"]}</Link>
        </div>
      );
    case "declined":
      return (
        <div className="flex flex-col items-start gap-3">
          <Heading>{copy["invite.declined"]}</Heading>
        </div>
      );
    case "accepted":
      return (
        <div className="flex flex-col items-start gap-4">
          <Heading>{copy["invite.accepted"]}</Heading>
          <Link href="/creator/deals" className={buttonStyles()}>{copy["invite.accepted.action"]}</Link>
        </div>
      );
    case "sign_in_sent":
      return (
        <div className="flex flex-col items-start gap-4">
          <Heading>{fillCopy(copy["invite.signin.sent"], { masked: phase.preview.invitedAddress ?? "" })}</Heading>
          <p className="text-body text-ink-soft">{copy["invite.signin.wrong_email"]}</p>
        </div>
      );
    case "unavailable":
      return (
        <div className="flex flex-col items-start gap-3">
          <Heading>{copy["invite.unavailable"]}</Heading>
          <Button variant="secondary" onClick={() => window.location.reload()}>{copy["invite.unavailable.action"]}</Button>
        </div>
      );
    case "valid":
    case "error":
      break;
  }

  const preview = phase.preview;
  const session = phase.state === "valid" ? phase.session : "signed_in";
  const masked = preview.invitedAddress ?? "";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="text-label text-ink-muted">{fillCopy(copy["invite.from"], { founder: preview.founderName, startup: preview.startupName })}</p>
        <Heading>{copy["invite.title"]}</Heading>
        {preview.offerTitle ? <p className="max-w-prose text-body-lg text-ink-soft">{preview.offerTitle}</p> : null}
      </header>

      {preview.founderNote ? (
        <Card>
          <CardTitle as="h2">{fillCopy(copy["invite.terms.note"], { founder: preview.founderName })}</CardTitle>
          <p className="mt-2 max-w-prose whitespace-pre-line text-body text-ink">{preview.founderNote}</p>
        </Card>
      ) : null}

      <Card>
        <CardTitle as="h2">{copy["invite.terms.title"]}</CardTitle>
        <div className="mt-2">
          <TermsBlock
            terms={preview.terms}
            deliverables={preview.deliverables}
            usageRights={preview.usageRights}
            paymentDays={preview.paymentDays}
            deliverableType={preview.deliverableType}
          />
        </div>
        <p className="mt-3 text-caption text-ink-muted">{fillCopy(copy["invite.expires"], { date: day(preview.expiresAt) })}</p>
      </Card>

      {!online ? <InlineNotice tone="warn">{copy["invite.offline"]}</InlineNotice> : null}
      {phase.state === "error" ? <InlineNotice tone="error">{copy["invite.error"]}</InlineNotice> : null}
      {notice ? <InlineNotice tone="error">{notice}</InlineNotice> : null}

      {session === "wrong_account" ? (
        <div className="flex flex-col items-start gap-3">
          <InlineNotice tone="warn">{fillCopy(copy["invite.wrong"], { masked })}</InlineNotice>
          <Link href="/sign-in" className={buttonStyles()}>{copy["invite.wrong.action"]}</Link>
        </div>
      ) : session === "signed_out" ? (
        <section aria-labelledby="invite-signin" className="flex flex-col items-start gap-3">
          <h2 id="invite-signin" className="text-title-2 font-semibold text-ink">{copy["invite.signin.title"]}</h2>
          {masked ? <p className="text-body text-ink-soft">{fillCopy(copy["invite.signin.hint"], { masked })}</p> : null}
          <Button loading={busy === "signin"} loadingLabel={copy["invite.signin.sending"]} disabled={!online} onClick={() => run("signin", preview)}>
            {copy["invite.signin.action"]}
          </Button>
        </section>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <Button loading={busy === "accept"} loadingLabel={copy["invite.accepting"]} disabled={!online} onClick={() => run("accept", preview)} className="w-full sm:w-auto">
            {copy["invite.accept"]}
          </Button>
          {confirmingDecline ? (
            <section aria-labelledby="invite-decline" className="flex w-full flex-col items-start gap-3 rounded-xl border border-line bg-sunken p-4">
              <h2 id="invite-decline" ref={declineHeading} tabIndex={-1} className="text-title-3 font-semibold text-ink">{copy["invite.decline.title"]}</h2>
              <p className="text-body text-ink-soft">{copy["invite.decline.body"]}</p>
              <div className="flex flex-wrap items-center gap-4">
                <Button variant="secondary" loading={busy === "decline"} loadingLabel={copy["invite.accepting"]} disabled={!online} onClick={() => run("decline", preview)}>
                  {copy["invite.decline"]}
                </Button>
                <button type="button" onClick={cancelDecline} className={link}>{copy["invite.decline.cancel"]}</button>
              </div>
            </section>
          ) : (
            <button ref={declineTrigger} type="button" onClick={() => setConfirmingDecline(true)} className={link}>
              {copy["invite.decline"]}
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col gap-1 text-caption text-ink-muted">
        <p>{copy["invite.no_fee"]}</p>
        <p>{copy["invite.direct"]}</p>
      </div>
    </div>
  );
}
