import type { Metadata } from "next";
import { CreatorAlertPreferences } from "@/components/alert-preferences/alert-preferences";

export const metadata: Metadata = { title: "New offer email alerts" };

export default function CreatorAlertPreferencesPage() {
  return <CreatorAlertPreferences />;
}
