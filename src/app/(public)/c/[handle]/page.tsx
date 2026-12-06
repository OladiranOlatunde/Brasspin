import type { Metadata } from "next";
import { PublicCreatorProfile } from "@/components/creator-profile/profile-screen";

type Props = { params: Promise<{ handle: string }> };

export const metadata: Metadata = { title: "Creator profile", robots: { index: false, follow: false } };

export default async function CreatorProofRecordPage({ params }: Props) {
  const { handle } = await params;
  return <PublicCreatorProfile handle={handle} />;
}
