"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AUTH_COPY as copy, type AuthCopyKey } from "@/components/copy/auth";
import { useOnline } from "@/components/hooks/use-online";
import {
  AUTH_LIMITS,
  defaultDestination,
  isPlausibleEmail,
  normaliseEmail,
  secondsLeft,
  titleKey,
  type SignInIntent,
} from "./auth-logic";
import { CheckEmailView } from "./check-email-view";
import { requestSignInLink, type RequestLinkResult } from "./request-link";
import { SignInForm, type OfferSummary } from "./sign-in-form";

type SignInFlowProps = {
  intent: SignInIntent;
  summary: OfferSummary | null;
  returnTo: string | null;
  linkProblem: AuthCopyKey | null;
  boardOpen: boolean;
};

type Phase = "idle" | "submitting" | "sent";

const FAILURE_KEY: Record<Exclude<RequestLinkResult, "sent">, AuthCopyKey> = {
  rate: "auth.err.rate",
  network: "auth.err.network",
  error: "auth.err.generic",
};

// S-02. The form and the confirmation swap in place, with no navigation (FES-001 section 14.3).
export function SignInFlow({ intent, summary, returnTo, linkProblem, boardOpen }: SignInFlowProps) {
  const online = useOnline();
  const [phase, setPhase] = useState<Phase>("idle");
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<AuthCopyKey | null>(null);
  const [failure, setFailure] = useState<AuthCopyKey | null>(null);
  const [resending, setResending] = useState(false);
  const [readyAt, setReadyAt] = useState(0);
  const [now, setNow] = useState(0);
  const previousPhase = useRef(phase);

  const destination = returnTo ?? defaultDestination(intent, boardOpen);

  // Move focus to the new heading when the screen swaps, so a screen reader hears the change.
  useEffect(() => {
    if (previousPhase.current !== phase) document.getElementById("auth-heading")?.focus();
    previousPhase.current = phase;
  }, [phase]);

  function startCooldown() {
    const start = Date.now();
    setNow(start);
    setReadyAt(start + AUTH_LIMITS.RESEND_COOLDOWN_SECONDS * 1000);
  }

  useEffect(() => {
    if (phase !== "sent") return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [phase, readyAt]);

  async function send(): Promise<RequestLinkResult> {
    return requestSignInLink(normaliseEmail(email), destination);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase === "submitting") return;
    if (!isPlausibleEmail(email)) {
      setFieldError("auth.err.invalid");
      setFailure(null);
      return;
    }
    setFieldError(null);
    setFailure(null);
    setPhase("submitting");
    const result = await send();
    if (result === "sent") {
      startCooldown();
      setPhase("sent");
      return;
    }
    setFailure(FAILURE_KEY[result]);
    setPhase("idle");
  }

  async function onResend() {
    if (resending) return;
    setFailure(null);
    setResending(true);
    const result = await send();
    setResending(false);
    if (result === "sent") startCooldown();
    else setFailure(FAILURE_KEY[result]);
  }

  if (phase === "sent") {
    return (
      <CheckEmailView
        email={normaliseEmail(email)}
        secondsUntilResend={secondsLeft(readyAt, now)}
        resending={resending}
        online={online}
        notice={failure}
        onResend={onResend}
        onChangeEmail={() => {
          setFailure(null);
          setPhase("idle");
        }}
      />
    );
  }

  const notice = failure
    ? ({ tone: "error", key: failure } as const)
    : linkProblem
      ? ({ tone: "warn", key: linkProblem } as const)
      : null;

  return (
    <SignInForm
      title={copy[titleKey(intent)]}
      summary={summary}
      email={email}
      onEmailChange={(value) => {
        setEmail(value);
        setFieldError(null);
      }}
      onSubmit={onSubmit}
      submitting={phase === "submitting"}
      online={online}
      fieldError={fieldError}
      notice={notice}
    />
  );
}
