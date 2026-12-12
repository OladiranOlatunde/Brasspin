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
import { APPLY_COPY as applyCopy } from "@/components/copy/apply";
import { Tick } from "@/components/flows/apply/apply-form";
import { APPLY_LIMITS } from "@/components/flows/apply/apply-limits";
import { codePoints, hasControlCharacters } from "@/components/flows/apply/apply-validation";
import { FormField } from "@/components/kit/form-field";
import { Input } from "@/components/ui/input";
import { creatorTermsData } from "./invite-terms";
import { TermsBlock } from "./terms-block";
import type { AcceptActions, AcceptView as View, InvitePreview, ProfileField } from "./invite-types";

type Props = { view: View; actions: AcceptActions };

const link = "inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2";
// The same name rule an application uses (UX only; the server checks it again).
const nameOk = (value: string) => {
  const text = value.trim();
  return codePoints(text) >= APPLY_LIMITS.DISPLAY_NAME_MIN && codePoints(text) <= APPLY_LIMITS.DISPLAY_NAME_MAX && !hasControlCharacters(text) && !/[\r\n]/.test(text);
};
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
  // A creator with no profile yet is asked for the same two things an application asks for, only when the server says so.
  const [needs, setNeeds] = useState<readonly ProfileField[]>([]);
  const [name, setName] = useState("");
  const [adult, setAdult] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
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

  async function accept(preview: InvitePreview) {
    if (busy || !online) return;
    const wantsName = needs.includes("display_name");
    const wantsAge = needs.includes("adult_attested");
    if ((wantsName && !nameOk(name)) || (wantsAge && !adult)) {
      setShowErrors(true);
      return;
    }
    setNotice(null);
    setBusy("accept");
    try {
      const result = await actions.accept({ displayName: wantsName ? name.trim() : undefined, adultAttested: wantsAge ? adult : undefined });
      if (result.ok) {
        setPhase({ state: "accepted", dealHref: result.dealHref });
      } else if (result.reason === "needs_profile") {
        setNeeds(result.fields);
        setShowErrors(false);
      } else if (result.reason === "closed") {
        setPhase({ state: "closed" });
      } else if (result.reason === "wrong_account") {
        setPhase({ state: "valid", preview, session: "wrong_account" });
      } else if (result.reason === "unavailable") {
        setPhase({ state: "unavailable", preview });
      } else {
        setNotice(copy["invite.error"]);
      }
    } catch {
      setNotice(copy["invite.error"]);
    }
    setBusy(null);
  }

  // Asks for the email link. The answer is the same for every token, so the screen says the same thing either way.
  async function sendSignInLink(preview: InvitePreview) {
    if (busy || !online) return;
    setNotice(null);
    setBusy("signin");
    try {
      const result = await actions.requestSignInLink();
      if (result.ok) setPhase({ state: "sign_in_sent", preview });
      else setNotice(copy["invite.signin.error"]);
    } catch {
      setNotice(copy["invite.signin.error"]);
    }
    setBusy(null);
  }

  async function decline() {
    if (busy || !online) return;
    setNotice(null);
    setBusy("decline");
    try {
      const result = await actions.decline();
      if (result.ok) {
        setConfirmingDecline(false);
        setPhase({ state: "declined" });
      } else if (result.reason === "closed") {
        setConfirmingDecline(false);
        setPhase({ state: "closed" });
      } else {
        setNotice(copy["invite.error"]);
      }
    } catch {
      setNotice(copy["invite.error"]);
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
    case "sign_in_sent": {
      const sentTo = phase.preview.invitedAddress;
      return (
        <div className="flex flex-col items-start gap-3">
          <Heading>{copy["invite.signin.sent.title"]}</Heading>
          <p role="status" className="max-w-prose text-body-lg text-ink-soft">
            {sentTo ? fillCopy(copy["invite.signin.sent.body"], { masked: sentTo }) : copy["invite.signin.sent.bodyPlain"]}
          </p>
          {notice ? <InlineNotice tone="error">{notice}</InlineNotice> : null}
          <Button variant="secondary" disabled={busy !== null || !online} onClick={() => sendSignInLink(phase.preview)}>
            {copy["invite.signin.sent.again"]}
          </Button>
        </div>
      );
    }
    case "accepted":
      return (
        <div className="flex flex-col items-start gap-4">
          <Heading>{copy["invite.accepted"]}</Heading>
          <Link href={phase.dealHref} className={buttonStyles()}>{copy["invite.accepted.action"]}</Link>
        </div>
      );
    case "load_failed":
      return (
        <div className="flex flex-col items-start gap-3">
          <Heading>{copy["invite.load_failed.title"]}</Heading>
          <p className="max-w-prose text-body-lg text-ink-soft">{copy["invite.load_failed.body"]}</p>
          <Button variant="secondary" onClick={() => window.location.reload()}>{copy["invite.error.action"]}</Button>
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
        <p className="text-label text-ink-muted">{fillCopy(copy["invite.from"], { founder: preview.founderName ?? "", startup: preview.startupName })}</p>
        <Heading>{copy["invite.title"]}</Heading>
        {preview.offerTitle ? <p className="max-w-prose text-body-lg text-ink-soft">{preview.offerTitle}</p> : null}
      </header>

      {preview.founderNote ? (
        <Card>
          <CardTitle as="h2">{fillCopy(copy["invite.terms.note"], { founder: preview.founderName ?? preview.startupName })}</CardTitle>
          <p className="mt-2 max-w-prose whitespace-pre-line text-body text-ink">{preview.founderNote}</p>
        </Card>
      ) : null}

      <Card>
        <CardTitle as="h2">{copy["invite.terms.title"]}</CardTitle>
        <div className="mt-2">
          <TermsBlock {...creatorTermsData(preview)} />
        </div>
        <p className="mt-3 text-caption text-ink-muted">{fillCopy(copy["invite.expires"], { date: day(preview.expiresAt) })}</p>
      </Card>

      {!online ? <InlineNotice tone="warn">{copy["invite.offline"]}</InlineNotice> : null}
      {phase.state === "error" ? <InlineNotice tone="error">{copy["invite.error"]}</InlineNotice> : null}
      {notice ? <InlineNotice tone="error">{notice}</InlineNotice> : null}

      {session === "wrong_account" ? (
        <div className="flex flex-col items-start gap-3">
          <InlineNotice tone="warn">{fillCopy(copy["invite.wrong"], { masked })}</InlineNotice>
          <Link href={actions.signInHref} className={buttonStyles()}>{copy["invite.wrong.action"]}</Link>
        </div>
      ) : session === "signed_out" ? (
        <section aria-labelledby="invite-signin" className="flex flex-col items-start gap-3">
          <h2 id="invite-signin" className="text-title-2 font-semibold text-ink">{copy["invite.signin.title"]}</h2>
          {masked ? <p className="text-body text-ink-soft">{fillCopy(copy["invite.signin.hint"], { masked })}</p> : null}
          <Button disabled={busy !== null || !online} onClick={() => sendSignInLink(preview)}>{busy === "signin" ? copy["invite.signin.busy"] : copy["invite.signin.action"]}</Button>
        </section>
      ) : (
        <div className="flex flex-col items-start gap-3">
          {needs.length > 0 ? (
            <section aria-labelledby="invite-profile" className="flex w-full flex-col gap-3">
              <h2 id="invite-profile" className="text-title-3 font-semibold text-ink">{copy["invite.profile.title"]}</h2>
              {showErrors ? <InlineNotice tone="error">{copy["invite.profile.error"]}</InlineNotice> : null}
              {needs.includes("display_name") ? (
                <FormField
                  label={applyCopy["ap.name.label"]}
                  helper={applyCopy["ap.name.helper"]}
                  error={showErrors && !nameOk(name) ? fillCopy(applyCopy["ap.err.name"], { min: APPLY_LIMITS.DISPLAY_NAME_MIN, max: APPLY_LIMITS.DISPLAY_NAME_MAX }) : undefined}
                  disabled={busy !== null}
                >
                  {(control) => (
                    <Input
                      id={control.id}
                      name="displayName"
                      autoComplete="name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      invalid={control.invalid}
                      disabled={control.disabled}
                      aria-describedby={control["aria-describedby"]}
                    />
                  )}
                </FormField>
              ) : null}
              {needs.includes("adult_attested") ? (
                <Tick
                  id="invite-adult"
                  label={applyCopy["ap.adult.ack"]}
                  checked={adult}
                  error={showErrors && !adult ? applyCopy["ap.err.adult"] : undefined}
                  disabled={busy !== null}
                  onChange={setAdult}
                  onBlur={() => undefined}
                />
              ) : null}
            </section>
          ) : null}
          <Button loading={busy === "accept"} loadingLabel={copy["invite.accepting"]} disabled={!online} onClick={() => accept(preview)} className="w-full sm:w-auto">
            {copy["invite.accept"]}
          </Button>
          {confirmingDecline ? (
            <section aria-labelledby="invite-decline" className="flex w-full flex-col items-start gap-3 rounded-xl border border-line bg-sunken p-4">
              <h2 id="invite-decline" ref={declineHeading} tabIndex={-1} className="text-title-3 font-semibold text-ink">{copy["invite.decline.title"]}</h2>
              <p className="text-body text-ink-soft">{copy["invite.decline.body"]}</p>
              <div className="flex flex-wrap items-center gap-4">
                <Button variant="secondary" loading={busy === "decline"} loadingLabel={copy["invite.accepting"]} disabled={!online} onClick={decline}>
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
