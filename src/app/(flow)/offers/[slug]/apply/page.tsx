import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/auth";
import { APPLY_COPY as copy } from "@/components/copy/apply";
import { fillCopy } from "@/components/copy/fill-copy";
import { ApplyClosed } from "@/components/flows/apply/apply-closed";
import { ApplyExisting } from "@/components/flows/apply/apply-existing";
import { ApplyFlow } from "@/components/flows/apply/apply-flow";
import { APPLY_LIMITS } from "@/components/flows/apply/apply-limits";
import { mockExistingApplication } from "@/components/flows/apply/mock-applications";
import { findMockOffer, MOCK_OFFERS } from "@/components/offers/mock-offers";
import { listBoard, NO_FILTERS } from "@/components/offers/offer-filters";
import { EnvError, readAuthEnv } from "@/config/env";
import { isFeatureEnabled } from "@/config/feature-flags";

// APPLICATIONS_ENABLED is read per request.
export const dynamic = "force-dynamic";

type ApplyPageProps = {
  params: Promise<{ slug: string }>;
};

// Sign-in is on only when AUTH_ENABLED is "true" and valid. Off or misconfigured means sample-data mode.
// Switch to signInAvailability() from src/config/feature-flags.ts once the auth-ui PR is on main.
function signInIsOn(): boolean {
  try {
    return readAuthEnv().enabled;
  } catch (error) {
    if (error instanceof EnvError) return false;
    throw error;
  }
}

export async function generateMetadata({ params }: ApplyPageProps): Promise<Metadata> {
  const { slug } = await params;
  const item = findMockOffer(slug);
  if (!item) return {};
  return { title: fillCopy(copy["ap.title"], { startup: item.offer.startupName }), robots: { index: false } };
}

// S-10. With sign-in on, a visitor without a session goes to sign-in and comes back here (US-04).
// With sign-in off, the form runs against sample data only.
export default async function ApplyPage({ params }: ApplyPageProps) {
  if (!isFeatureEnabled("applications")) notFound();
  const { slug } = await params;
  const item = findMockOffer(slug);
  if (!item) notFound();
  const { offer } = item;

  if (signInIsOn() && !(await getSession())) {
    const query = new URLSearchParams({ intent: "apply", offer: offer.slug, returnTo: `/offers/${offer.slug}/apply` });
    redirect(`/sign-in?${query}`);
  }

  const boardOpen = isFeatureEnabled("board");
  const existing = mockExistingApplication(offer.slug);
  const similar = listBoard(MOCK_OFFERS, NO_FILTERS)
    .map((other) => other.offer)
    .filter((other) => other.status === "live" && other.slug !== offer.slug)
    .slice(0, APPLY_LIMITS.SIMILAR_OFFERS);

  return (
    <div className="mx-auto flex w-full max-w-form flex-col gap-4 py-6">
      <Link
        href={`/offers/${offer.slug}`}
        className="inline-flex min-h-11 items-center self-start text-label text-brand underline underline-offset-2"
      >
        {copy["ap.back"]}
      </Link>
      {existing ? (
        <ApplyExisting startupName={offer.startupName} existing={existing} />
      ) : offer.status === "live" ? (
        <ApplyFlow offer={offer} similar={similar} boardOpen={boardOpen} />
      ) : (
        <ApplyClosed reason={offer.status === "full" ? "full" : "ended"} similar={similar} boardOpen={boardOpen} />
      )}
    </div>
  );
}
