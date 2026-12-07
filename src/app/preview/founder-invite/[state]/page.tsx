import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FounderInvitePreview } from "@/components/invites/founder-invite-preview";
import { findMockFounder } from "@/components/invites/mock-invites";

type PreviewPageProps = { params: Promise<{ state: string }> };

export const metadata: Metadata = { title: "Send an invite preview", robots: { index: false, follow: false }, referrer: "no-referrer" };

// A review aid: the founder's send-invite screen in each state, on sample data. It does not exist in production.
export default async function FounderInvitePreviewPage({ params }: PreviewPageProps) {
  if (process.env.NODE_ENV === "production") notFound();
  const view = findMockFounder((await params).state);
  if (!view) notFound();
  return (
    <main id="main" className="mx-auto w-full max-w-marketing px-4 py-6 md:px-6 lg:px-8">
      <FounderInvitePreview view={view} />
    </main>
  );
}
