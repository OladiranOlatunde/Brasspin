import type { Metadata } from "next";
import { CreatorRebookInvitation } from "@/components/rebook/rebook-flow";

export const metadata: Metadata = { title: "Private creator invitation" };

export default function CreatorInvitationPage() {
  return <CreatorRebookInvitation />;
}
