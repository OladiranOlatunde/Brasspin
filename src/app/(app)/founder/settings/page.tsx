import type { Metadata } from "next";
import { SHELL_COPY as copy } from "@/components/copy/shell";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: copy["nav.founder.settings"] };

export default function FounderSettingsPage() {
  return <PageHeader title={copy["nav.founder.settings"]} />;
}
