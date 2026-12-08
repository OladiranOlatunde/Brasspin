import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AcceptPreview } from "@/components/invites/accept-preview";
import { findMockAccept } from "@/components/invites/mock-invites";

type PreviewPageProps = { params: Promise<{ state: string }> };

// A private invite is never indexed, referred or cached (Designer PR 119 section 5).
export const metadata: Metadata = { title: "Invite preview", robots: { index: false, follow: false }, referrer: "no-referrer" };

// A review aid: the creator's invite screen in each state, on sample data. It does not exist in production. The real
// route /invite/[token] waits on the Backend contract (see the PR).
export default async function InvitePreviewPage({ params }: PreviewPageProps) {
  if (process.env.NODE_ENV === "production") notFound();
  const { state } = await params;
  const view = findMockAccept(state);
  if (!view) notFound();
  return (
    <main id="main" className="mx-auto w-full max-w-form px-4 py-6">
      <AcceptPreview view={view} needsProfile={state === "needs-profile"} />
    </main>
  );
}
