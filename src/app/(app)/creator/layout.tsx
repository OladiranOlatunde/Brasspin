import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";

export default function CreatorLayout({ children }: { children: ReactNode }) {
  return <AppShell role="creator">{children}</AppShell>;
}
