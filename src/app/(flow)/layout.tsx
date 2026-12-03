import type { ReactNode } from "react";
import { Wordmark } from "@/components/shell/wordmark";

// Flows have no tab bar: the sticky action owns the bottom of the screen (FES-001 section 12.2).
export default function FlowLayout({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell min-h-dvh bg-paper">
      <header className="mx-auto w-full max-w-list px-4 py-2 md:px-6 lg:px-8">
        <Wordmark />
      </header>
      <main id="main" className="mx-auto w-full max-w-list px-4 pb-6 md:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
