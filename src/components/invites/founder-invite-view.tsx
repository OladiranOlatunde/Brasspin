"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { INVITES_COPY as copy } from "@/components/copy/invites";
import { fillCopy } from "@/components/copy/fill-copy";
import { isPlausibleEmail, normaliseEmail } from "@/components/flows/auth/auth-logic";
import { useOnline } from "@/components/hooks/use-online";
import { Card } from "@/components/kit/card";
import { CardTitle } from "@/components/kit/card-title";
import { CopyButton } from "@/components/kit/copy-button";
import { EmptyState } from "@/components/kit/empty-state";
import { FormField } from "@/components/kit/form-field";
import { InlineNotice } from "@/components/kit/inline-notice";
import { formatDay } from "@/components/offers/format-day";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { INVITE_LIMITS } from "./invite-limits";
import { atSendLimit, canResend, canRevoke, statusLabel } from "./invite-status";
import { OfferTermsSummary } from "./offer-terms-summary";
import type { FounderActions, FounderInvite, FounderInviteView as View } from "./invite-types";

type Props = { view: View; actions: FounderActions };

const link = "inline-flex min-h-11 items-center text-label text-brand underline underline-offset-2";
const day = (iso: string) => formatDay(iso.slice(0, 10));

function Heading({ children }: { children: string }) {
  return <h1 id="founder-invite-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">{children}</h1>;
}

type RowProps = { invite: FounderInvite; actions: FounderActions; online: boolean; onChange: (invite: FounderInvite) => void };

function InviteRow({ invite, actions, online, onChange }: RowProps) {
  const [busy, setBusy] = useState<"resend" | "revoke" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const confirmHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (confirming) confirmHeading.current?.focus();
  }, [confirming]);

  async function resend() {
    if (busy || !online) return;
    setBusy("resend");
    setMessage(null);
    const result = await actions.resend(invite.inviteId).catch(() => ({ ok: false as const }));
    if (result.ok) {
      onChange(result.invite);
      setMessage({ tone: "info", text: copy["founder.invites.resend.done"] });
    } else setMessage({ tone: "error", text: copy["founder.invites.error"] });
    setBusy(null);
  }

  async function revoke() {
    if (busy || !online) return;
    setBusy("revoke");
    setMessage(null);
    const result = await actions.revoke(invite.inviteId).catch(() => ({ ok: false as const }));
    if (result.ok) {
      setConfirming(false);
      onChange(result.invite);
      setMessage({ tone: "info", text: copy["founder.invites.revoked"] });
    } else setMessage({ tone: "error", text: copy["founder.invites.error"] });
    setBusy(null);
  }

  const failed = invite.delivery === "failed" && invite.status === "pending";
  const notSent = invite.delivery === "not_sent" && invite.status === "pending";
  return (
    <li className="flex flex-col gap-2 py-4">
      <p className="break-all text-body text-ink">{invite.inviteeEmail}</p>
      <p className="text-label text-ink">{statusLabel(invite.status)}</p>
      <p className="text-caption text-ink-muted">
        {invite.status === "expired" ? fillCopy(copy["founder.invites.expired_on"], { date: day(invite.expiresAt) }) : invite.status === "pending" ? fillCopy(copy["founder.invites.expires"], { date: day(invite.expiresAt) }) : null}
        {invite.status === "pending" ? ` · ${fillCopy(copy["founder.invites.sent_count"], { n: invite.sendCount, max: invite.maxSends })}` : null}
      </p>
      {failed ? <InlineNotice tone="warn">{copy["founder.invite.failed"]}</InlineNotice> : null}
      {notSent ? <InlineNotice tone="warn">{copy["founder.invites.delivery.not_sent"]}</InlineNotice> : null}
      {invite.status === "pending" && invite.delivery === "sent" ? <p className="text-caption text-ink-muted">{copy["founder.invites.delivery.sent"]}</p> : null}
      {invite.status === "pending" && (invite.delivery === "pending" || invite.delivery === "unknown") ? <p className="text-caption text-ink-muted">{copy["founder.invites.delivery.pending"]}</p> : null}
      {message ? <p role={message.tone === "error" ? "alert" : "status"} className={message.tone === "error" ? "text-caption text-disputed" : "text-caption text-ink-soft"}>{message.text}</p> : null}
      {atSendLimit(invite) ? <p className="text-caption text-ink-muted">{copy["founder.invites.resend.limit"]}</p> : null}

      {invite.status === "pending" && invite.link ? (
        <div className="flex flex-col items-start gap-1">
          <p className="max-w-prose text-caption text-ink-muted">{copy["founder.invites.link.body"]}</p>
          <CopyButton text={invite.link} label={copy["founder.invites.link.copy"]} copiedLabel={copy["founder.invites.link.copied"]} variant="secondary" />
        </div>
      ) : null}

      {invite.status === "accepted" && invite.dealId ? (
        <Link href={`/founder/deals/${encodeURIComponent(invite.dealId)}/deliverables/1`} className={`${link} self-start`}>{copy["founder.invites.view_deal"]}</Link>
      ) : null}

      {confirming ? (
        <section aria-labelledby={`revoke-${invite.inviteId}`} className="flex flex-col items-start gap-3 rounded-xl border border-line bg-sunken p-4">
          <h3 id={`revoke-${invite.inviteId}`} tabIndex={-1} ref={confirmHeading} className="text-title-3 font-semibold text-ink">{copy["founder.invites.revoke.title"]}</h3>
          <p className="max-w-prose text-body text-ink-soft">{copy["founder.invites.revoke.body"]}</p>
          <div className="flex flex-wrap items-center gap-4">
            <Button variant="destructive" loading={busy === "revoke"} loadingLabel={copy["founder.invites.revoke.confirm"]} disabled={!online} onClick={revoke}>
              {copy["founder.invites.revoke.confirm"]}
            </Button>
            <button type="button" className={link} onClick={() => { setConfirming(false); queueMicrotask(() => trigger.current?.focus()); }}>
              {copy["founder.invites.revoke.keep"]}
            </button>
          </div>
        </section>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4">
          {canResend(invite) ? (
            <Button variant="secondary" size="sm" loading={busy === "resend"} loadingLabel={copy["founder.invites.resend"]} disabled={!online} onClick={resend}>
              {copy["founder.invites.resend"]}
            </Button>
          ) : null}
          {canRevoke(invite) ? (
            <button ref={trigger} type="button" className={link} onClick={() => setConfirming(true)}>{copy["founder.invites.revoke"]}</button>
          ) : null}
        </div>
      )}
    </li>
  );
}

// The founder's send-invite screen for one offer (Designer PR 119 section 6): the terms the creator will see, one field for who
// to invite, and every invite for the offer with its status. One ink button. "Sent" is claimed only when the server
// says the email went out; until then the screen says it is still checking.
export function FounderInviteView({ view, actions }: Props) {
  const online = useOnline();
  const [invites, setInvites] = useState<readonly FounderInvite[]>(view.state === "ready" ? view.invites : []);
  const [capacity, setCapacity] = useState(view.state === "ready" ? view.capacity : "available");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  // Asked for only when the server says the offer uses a promo code for each creator.
  const [askPromo, setAskPromo] = useState(false);
  const [promo, setPromo] = useState("");
  const [promoError, setPromoError] = useState<string | undefined>(undefined);
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [banner, setBanner] = useState<{ tone: "success" | "warn" | "error"; text: string; action?: "list" | "retry" } | null>(null);
  const attempts = useRef(0);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);

  switch (view.state) {
    case "loading":
      return (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Heading>{copy["founder.invite.title"]}</Heading>
          <p role="status" className="text-body text-ink-soft">{copy["founder.invite.loading"]}</p>
          <Skeleton className="h-12" />
          <Skeleton className="h-40" />
        </div>
      );
    case "empty_offer":
      return (
        <EmptyState
          headingLevel="h1"
          title={copy["founder.invite.empty.title"]}
          body={copy["founder.invite.empty.body"]}
          action={<Link href="/founder/offers/new" className={buttonStyles()}>{copy["founder.invite.empty.action"]}</Link>}
        />
      );
    case "denied":
      return (
        <div className="flex flex-col items-start gap-4">
          <Heading>{copy["founder.invite.title"]}</Heading>
          <InlineNotice tone="error">{copy["founder.invite.denied"]}</InlineNotice>
          <Link href="/founder/offers" className={buttonStyles()}>{copy["founder.invite.denied.action"]}</Link>
        </div>
      );
    case "not_live":
      return (
        <div className="flex flex-col items-start gap-3">
          <Heading>{copy["founder.invite.not_live.title"]}</Heading>
          <p className="max-w-prose text-body-lg text-ink-soft">{copy["founder.invite.not_live.body"]}</p>
          <Link href="/founder/offers" className={buttonStyles()}>{copy["founder.invite.denied.action"]}</Link>
        </div>
      );
    case "load_failed":
      return (
        <div className="flex flex-col items-start gap-3">
          <Heading>{copy["founder.invite.load_failed.title"]}</Heading>
          <p className="max-w-prose text-body-lg text-ink-soft">{copy["founder.invite.load_failed.body"]}</p>
          <Button variant="secondary" onClick={() => window.location.reload()}>{copy["founder.invite.error.action"]}</Button>
        </div>
      );
    case "ready":
      break;
  }

  const trimmed = normaliseEmail(email);
  const emailError = !touched ? undefined : trimmed === "" ? copy["founder.invite.err.email.empty"] : !isPlausibleEmail(trimmed) ? copy["founder.invite.err.email.invalid"] : undefined;
  const noteError = note.length > INVITE_LIMITS.NOTE_MAX ? fillCopy(copy["founder.invite.err.note.long"], { max: INVITE_LIMITS.NOTE_MAX }) : undefined;

  function upsert(next: FounderInvite) {
    setInvites((current) => (current.some((item) => item.inviteId === next.inviteId) ? current.map((item) => (item.inviteId === next.inviteId ? next : item)) : [next, ...current]));
  }

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (sending || !online) return;
    setTouched(true);
    if (trimmed === "" || !isPlausibleEmail(trimmed) || noteError) {
      emailInput.current?.focus();
      return;
    }
    if (askPromo && promo.trim() === "") {
      setPromoError(copy["founder.invite.promo.required"]);
      return;
    }
    setPromoError(undefined);
    setBanner(null);
    attempts.current += 1;
    setSending(true);
    try {
      const result = await actions.create({ email: trimmed, note: note.trim() === "" ? null : note.trim(), ...(askPromo ? { promoCode: promo.trim() } : {}) });
      if (result.ok) {
        upsert(result.invite);
        setEmail("");
        setNote("");
        setPromo("");
        setTouched(false);
        const sent = result.invite.delivery === "sent";
        setBanner(
          result.invite.delivery === "failed"
            ? { tone: "warn", text: copy["founder.invite.failed"] }
            : { tone: sent ? "success" : "warn", text: sent ? fillCopy(copy["founder.invite.sent"], { email: result.invite.inviteeEmail ?? trimmed }) : copy["founder.invite.created"] },
        );
      } else if (result.reason === "duplicate") setBanner({ tone: "warn", text: copy["founder.invite.duplicate"], action: "list" });
      else if (result.reason === "no_capacity") setCapacity("none");
      else if (result.reason === "needs_promo") {
        setAskPromo(true);
        setPromoError(copy["founder.invite.promo.required"]);
      } else if (result.reason === "invalid_promo") {
        setAskPromo(true);
        setPromoError(result.message);
      } else if (result.reason === "not_live") setBanner({ tone: "warn", text: copy["founder.invite.not_live.title"] });
      else if (result.reason === "invalid_email") emailInput.current?.focus();
      else setBanner({ tone: "error", text: copy["founder.invite.error"], action: "retry" });
    } catch {
      setBanner({ tone: "error", text: copy["founder.invite.error"], action: "retry" });
    }
    setSending(false);
  }

  const offer = view.offer;
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Heading>{copy["founder.invite.title"]}</Heading>
        <p className="max-w-prose text-body-lg text-ink-soft">{copy["founder.invite.lead"]}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          {!online ? <InlineNotice tone="warn">{copy["founder.invite.offline"]}</InlineNotice> : null}
          {capacity === "none" ? (
            <InlineNotice tone="warn" action={<Link href="/pricing" className={link}>{copy["founder.invite.nocapacity.action"]}</Link>}>
              {copy["founder.invite.nocapacity"]}
            </InlineNotice>
          ) : (
            <form noValidate onSubmit={submit} className="flex flex-col gap-4">
              <FormField label={copy["founder.invite.email"]} helper={copy["founder.invite.email.helper"]} error={emailError} disabled={sending}>
                {(control) => (
                  <Input
                    ref={emailInput}
                    id={control.id}
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={INVITE_LIMITS.EMAIL_MAX}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    onBlur={() => setTouched(true)}
                    invalid={control.invalid}
                    disabled={control.disabled}
                    aria-describedby={control["aria-describedby"]}
                  />
                )}
              </FormField>
              <FormField label={copy["founder.invite.note"]} helper={fillCopy(copy["founder.invite.note.helper"], { max: INVITE_LIMITS.NOTE_MAX })} error={noteError} disabled={sending}>
                {(control) => (
                  <Textarea
                    id={control.id}
                    name="note"
                    rows={3}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    invalid={control.invalid}
                    disabled={control.disabled}
                    aria-describedby={control["aria-describedby"]}
                  />
                )}
              </FormField>
              {askPromo ? (
                <FormField label={copy["founder.invite.promo"]} helper={copy["founder.invite.promo.helper"]} error={promoError} disabled={sending}>
                  {(control) => (
                    <Input
                      id={control.id}
                      name="promoCode"
                      autoCapitalize="characters"
                      spellCheck={false}
                      value={promo}
                      onChange={(event) => setPromo(event.target.value)}
                      invalid={control.invalid}
                      disabled={control.disabled}
                      aria-describedby={control["aria-describedby"]}
                    />
                  )}
                </FormField>
              ) : null}
              {banner ? (
                <InlineNotice
                  tone={banner.tone}
                  action={
                    banner.action === "list" ? (
                      <button type="button" className={link} onClick={() => listHeading.current?.focus()}>{copy["founder.invite.duplicate.action"]}</button>
                    ) : banner.action === "retry" ? (
                      <button type="button" className={link} onClick={() => submit()}>{copy["founder.invite.error.action"]}</button>
                    ) : undefined
                  }
                >
                  {banner.text}
                </InlineNotice>
              ) : null}
              <Button type="submit" loading={sending} loadingLabel={copy["founder.invite.sending"]} disabled={!online} className="self-start">
                {copy["founder.invite.cta"]}
              </Button>
            </form>
          )}
        </div>

        <Card>
          <CardTitle as="h2">{copy["founder.invite.summary"]}</CardTitle>
          {offer.offerTitle ? <p className="mt-1 text-body text-ink-soft">{offer.offerTitle}</p> : null}
          <div className="mt-2">
            <OfferTermsSummary offer={offer} />
          </div>
          <Link href="/founder/offers" className={`${link} mt-2`}>{copy["founder.invite.edit"]}</Link>
        </Card>
      </div>

      <section aria-labelledby="founder-invites" className="flex flex-col gap-1">
        <h2 id="founder-invites" ref={listHeading} tabIndex={-1} className="text-title-2 font-semibold text-ink">{copy["founder.invites.title"]}</h2>
        {invites.length === 0 ? (
          <p className="text-body text-ink-soft">{copy["founder.invites.empty"]}</p>
        ) : (
          <ul className="divide-y divide-line">
            {invites.map((invite) => (
              <InviteRow key={invite.inviteId} invite={invite} actions={actions} online={online} onChange={upsert} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
