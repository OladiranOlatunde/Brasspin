import type { Metadata } from "next";
import { AUTH_COPY as copy } from "@/components/copy/auth";
import { errorKeyFromParam, parseIntent } from "@/components/flows/auth/auth-logic";
import { safeReturnTo } from "@/components/flows/auth/return-to";
import { SignInFlow } from "@/components/flows/auth/sign-in-flow";
import { SignInUnavailable } from "@/components/flows/auth/sign-in-unavailable";
import { findMockOffer } from "@/components/offers/mock-offers";
import { isFeatureEnabled, signInAvailability } from "@/config/feature-flags";

type SignInPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Pages behind or around sign-in are not indexed (PRD SEO rules).
export const metadata: Metadata = { title: copy["auth.title.generic"], robots: { index: false }, referrer: "no-referrer" };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// S-02. Reads AUTH_ENABLED through the flag helper on each request; nothing here touches a secret.
export default async function SignInPage({ searchParams }: SignInPageProps) {
  if (signInAvailability() !== "available") {
    return (
      <div className="mx-auto w-full max-w-form py-6">
        <SignInUnavailable boardOpen={isFeatureEnabled("board")} />
      </div>
    );
  }

  const params = await searchParams;
  const intent = parseIntent(params.intent);
  const offer = intent === "apply" ? findMockOffer(first(params.offer) ?? "")?.offer : undefined;

  return (
    <div className="mx-auto w-full max-w-form py-6">
      <SignInFlow
        intent={intent}
        summary={offer ? { startupName: offer.startupName, payCents: offer.payCents } : null}
        returnTo={safeReturnTo(first(params.returnTo))}
        linkProblem={errorKeyFromParam(params.error)}
        boardOpen={isFeatureEnabled("board")}
      />
    </div>
  );
}
