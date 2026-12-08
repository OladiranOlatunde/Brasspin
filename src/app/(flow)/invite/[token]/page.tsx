import type { Metadata } from "next";
import { InviteScreen } from "@/components/invites/invite-screen";
import { loadInvite } from "@/components/invites/load-invite";

// The token in the path is a credential: nothing indexes this page, no referrer carries the address away, and it is
// never cached or prerendered (ADR-038, Designer PR 119 section 5).
export const metadata: Metadata = { title: "Your invitation", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

type InvitePageProps = { params: Promise<{ token: string }> };

export default async function InvitePage({ params }: InvitePageProps) {
  const { token } = await params;
  return <InviteScreen view={await loadInvite(token)} token={token} />;
}
