import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { INVITES_COPY as copy } from "@/components/copy/invites";
import { FounderInviteScreen } from "@/components/invites/founder-invite-screen";
import { loadFounderInvite } from "@/components/invites/load-founder-invite";

// A founder's own screen: never indexed, never cached, read fresh each time (the invites change as creators answer).
export const metadata: Metadata = { title: copy["founder.invite.title"], robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type FounderInvitePageProps = { params: Promise<{ slug: string }> };

export default async function FounderInvitePage({ params }: FounderInvitePageProps) {
  const { slug } = await params;
  const loaded = await loadFounderInvite(slug);
  if (loaded.kind === "signin") redirect(`/sign-in?returnTo=${encodeURIComponent(`/founder/offers/${slug}/invite`)}`);
  return <FounderInviteScreen view={loaded.view} offerId={loaded.offerId ?? ""} />;
}
