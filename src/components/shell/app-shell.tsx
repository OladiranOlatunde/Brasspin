import type { ReactNode } from "react";
import { BottomTabs } from "./bottom-tabs";
import type { Role } from "./nav-config";
import { Sidebar } from "./sidebar";

type AppShellProps = {
  role: Role;
  children: ReactNode;
};

// Bottom tabs below lg, a 240px sidebar from lg (FES-001 sections 12.2 and 12.3).
export function AppShell({ role, children }: AppShellProps) {
  return (
    <div className="app-shell flex min-h-dvh bg-paper">
      <Sidebar role={role} />
      <main id="main" className="min-w-0 flex-1 pb-24 lg:pb-0">
        <div className="mx-auto w-full max-w-list px-4 py-6 md:px-6 lg:px-8">{children}</div>
      </main>
      <BottomTabs role={role} />
    </div>
  );
}
