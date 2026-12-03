import type { Metadata } from "next";
import { SHELL_COPY as copy } from "@/components/copy/shell";
import { FirstRunPage } from "@/components/shell/first-run-page";

export const metadata: Metadata = { title: copy["nav.creator.earnings"] };

export default function CreatorEarningsPage() {
  return (
    <FirstRunPage
      title={copy["nav.creator.earnings"]}
      empty={{
        title: copy["empty.creator.earnings.title"],
        body: copy["empty.creator.earnings.body"],
      }}
      action={{ href: "/offers", label: copy["empty.creator.earnings.action"] }}
    />
  );
}
