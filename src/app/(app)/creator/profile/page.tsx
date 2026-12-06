import type { Metadata } from "next";
import { SHELL_COPY as copy } from "@/components/copy/shell";
import { CreatorProfileScreen } from "@/components/creator-profile/profile-screen";

export const metadata: Metadata = { title: copy["nav.creator.profile"] };

export default function CreatorProfilePage() {
  return <CreatorProfileScreen />;
}
