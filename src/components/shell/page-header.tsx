import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  action?: ReactNode;
};

export function PageHeader({ title, action }: PageHeaderProps) {
  return (
    <header className="mb-6 flex items-center justify-between gap-4">
      <h1 className="text-title-1 font-semibold text-ink">{title}</h1>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
