import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";

export default function FounderLayout({ children }: { children: ReactNode }) {
  return <AppShell role="founder">{children}</AppShell>;
}
