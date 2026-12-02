import type { Metadata } from "next";
import { SHELL_COPY as copy } from "@/components/copy/shell";
import { FirstRunPage } from "@/components/shell/first-run-page";

export const metadata: Metadata = { title: copy["nav.creator.deals"] };

export default function CreatorDealsPage() {
  return (
    <FirstRunPage
      title={copy["nav.creator.deals"]}
      empty={{ title: copy["empty.creator.deals.title"], body: copy["empty.creator.deals.body"] }}
      action={{ href: "/offers", label: copy["empty.creator.deals.action"] }}
    />
  );
}
