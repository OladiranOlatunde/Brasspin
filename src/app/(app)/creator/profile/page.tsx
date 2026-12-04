import type { Metadata } from "next";
import { SHELL_COPY as copy } from "@/components/copy/shell";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: copy["nav.creator.profile"] };

export default function CreatorProfilePage() {
  return <PageHeader title={copy["nav.creator.profile"]} />;
}
