import Link from "next/link";
import { Card } from "@/components/kit/card";
import { buttonStyles } from "@/components/ui/button-styles";
import { PageHeader } from "./page-header";

type FirstRunPageProps = {
  title: string;
  empty: { title: string; body: string };
  action?: { href: string; label: string };
};

// FES-001 section 17.8: a first-run empty state has a reason, a promise and one action.
export function FirstRunPage({ title, empty, action }: FirstRunPageProps) {
  return (
    <>
      <PageHeader title={title} />
      <Card
        state={{
          status: "empty",
          title: empty.title,
          body: empty.body,
          action: action ? (
            <Link href={action.href} className={buttonStyles()}>
              {action.label}
            </Link>
          ) : undefined,
        }}
      />
    </>
  );
}
