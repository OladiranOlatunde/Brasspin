import type { Metadata } from "next";
import Link from "next/link";
import { ALERT_PREFERENCES_COPY as alertCopy } from "@/components/copy/alert-preferences";
import { SHELL_COPY as copy } from "@/components/copy/shell";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: copy["nav.creator.profile"] };

export default function CreatorProfilePage() {
  return (
    <div>
      <PageHeader title={copy["nav.creator.profile"]} />
      <Link href="/creator/settings/alerts" className="underline underline-offset-2">{alertCopy.profileLink}</Link>
    </div>
  );
}
