import type { Metadata } from "next";
import Link from "next/link";
import { ALERT_PREFERENCES_COPY as alertCopy } from "@/components/copy/alert-preferences";
import { SHELL_COPY as copy } from "@/components/copy/shell";
import { CreatorProfileScreen } from "@/components/creator-profile/profile-screen";

export const metadata: Metadata = { title: copy["nav.creator.profile"] };

export default function CreatorProfilePage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <CreatorProfileScreen />
      <Link href="/creator/settings/alerts" className="underline underline-offset-2">{alertCopy.profileLink}</Link>
    </div>
  );
}
