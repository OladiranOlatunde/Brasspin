import type { Metadata } from "next";
import { FounderRebookFlow } from "@/components/rebook/rebook-flow";

export const metadata: Metadata = { title: "Work with this creator again" };

export default function RebookPage() {
  return <FounderRebookFlow />;
}
