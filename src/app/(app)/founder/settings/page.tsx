import type { Metadata } from "next";
import { FounderAlertPreferences } from "@/components/alert-preferences/alert-preferences";
import { SHELL_COPY as copy } from "@/components/copy/shell";

export const metadata: Metadata = { title: copy["nav.founder.settings"] };

export default function FounderSettingsPage() {
  return <FounderAlertPreferences />;
}
