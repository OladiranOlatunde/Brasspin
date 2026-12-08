"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SHELL_COPY } from "@/components/copy/shell";
import { cn } from "@/components/cn";
import { isActivePath, NAV_ITEMS, type NavItem, type Role } from "./nav-config";
import { NavIcon } from "./nav-icon";
import { Wordmark } from "./wordmark";

type SidebarProps = {
  role: Role;
  // Already filtered by the feature flags on the server. Defaults to every item.
  items?: readonly NavItem[];
};

export function Sidebar({ role, items = NAV_ITEMS[role] }: SidebarProps) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r border-line bg-surface p-4 lg:flex">
      <Wordmark />
      <nav aria-label={SHELL_COPY["nav.label"]}>
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const active = isActivePath(pathname, item);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-lg px-3 text-label",
                    active ? "bg-brand-tint text-brand-ink" : "text-ink-soft hover:bg-sunken",
                  )}
                >
                  <NavIcon name={item.icon} size={20} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
