import type { Metadata } from "next";
import { SHELL_COPY as copy } from "@/components/copy/shell";
import { FirstRunPage } from "@/components/shell/first-run-page";

export const metadata: Metadata = { title: copy["nav.founder.results"] };

export default function FounderResultsPage() {
  return (
    <FirstRunPage
      title={copy["nav.founder.results"]}
      empty={{ title: copy["empty.founder.results.title"], body: copy["empty.founder.results.body"] }}
      action={{ href: "/founder/offers", label: copy["empty.founder.results.action"] }}
    />
  );
}
